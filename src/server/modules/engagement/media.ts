import "server-only"
import { z } from "zod"
import type { MediaKind } from "@/generated/prisma/enums"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import { AccessError, canDo } from "@/server/guards/guards"
import { canReadLessonFile } from "@/server/modules/lms/content"
import { trainerSwitchOn } from "@/server/modules/lms/scope"
import { deleteFile, FileRefused, uploadFile } from "@/server/storage/storage"
import type { MediaFolderRow, MediaRow } from "@/components/lms/media-library"

// The shared media library: two folder levels, uploads, tags, delete.
// A File lesson can use a library file; a file in use cannot be deleted.

async function mayUse(ctx: Context): Promise<boolean> {
  if (await canDo(ctx, "lessons", "full")) return true
  // A trainer with "Add lessons and upload materials" on.
  return (
    ctx.viewer?.role === "trainer" &&
    (await canDo(ctx, "lessons", "view")) &&
    (await trainerSwitchOn(ctx, "lessons.manage"))
  )
}

async function requireLibrary(ctx: Context) {
  if (!(await mayUse(ctx))) throw new AccessError("FORBIDDEN")
}

const kindLabel: Record<MediaKind, MediaRow["kind"]> = {
  VIDEO: "Video",
  PDF: "PDF",
  IMAGE: "Image",
  AUDIO: "Audio",
  SLIDES: "Slides",
}

const kindOf: Record<string, MediaKind> = {
  pdf: "PDF",
  png: "IMAGE",
  jpg: "IMAGE",
  jpeg: "IMAGE",
  gif: "IMAGE",
  webp: "IMAGE",
  ppt: "SLIDES",
  pptx: "SLIDES",
}

export function formatSize(bytes: number) {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}

export async function mediaLibrary(
  ctx: Context,
): Promise<{ folders: MediaFolderRow[]; items: MediaRow[]; canEdit: boolean }> {
  await requireLibrary(ctx)
  const [folders, items] = await Promise.all([
    ctx.db.mediaFolder.findMany({ orderBy: { name: "asc" } }),
    ctx.db.mediaItem.findMany({ orderBy: { title: "asc" } }),
  ])
  const lessons = await ctx.db.lesson.findMany({
    where: { fileKey: { in: items.map((i) => i.fileKey) } },
    select: { title: true, fileKey: true, course: { select: { name: true } } },
    orderBy: { title: "asc" },
  })
  return {
    folders: folders.map((f) => ({
      id: f.id,
      name: f.name,
      parentId: f.parentId ?? undefined,
    })),
    items: items.map((i) => ({
      id: i.id,
      folderId: i.folderId,
      title: i.title,
      kind: kindLabel[i.kind],
      size: formatSize(i.sizeBytes),
      tags: (i.tags as string[] | null) ?? [],
      usedIn: lessons
        .filter((l) => l.fileKey === i.fileKey)
        .map((l) => `${l.title} (${l.course.name})`),
      fileKey: i.fileKey,
      managed: true,
    })),
    canEdit: true,
  }
}

const write = {
  module: "lms" as const,
  permission: { module: "lessons" as const, level: "view" as const },
}

export function saveFolderFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: z.object({
        id: z.string().optional(),
        name: z.string().trim().min(1, "Name the folder.").max(120),
        parentId: z.string().optional(),
      }),
      ...write,
      audit: (input, r: { id: string }) => ({
        action: input.id ? "update" : "create",
        module: "lms",
        recordType: "media_folder",
        recordId: r.id,
        summary: `Saved media folder ${input.name}`,
      }),
    },
    async ({ tx }, input) => {
      await requireLibrary(ctx)
      const parentId = input.parentId || null
      if (parentId) {
        const parent = await tx.mediaFolder.findFirst({
          where: { id: parentId },
          select: { parentId: true },
        })
        if (!parent) throw new ActionError("This folder no longer exists.")
        if (parent.parentId)
          throw new ActionError("Folders go two levels deep.")
      }
      const clash = await tx.mediaFolder.findFirst({
        where: {
          parentId,
          name: { equals: input.name, mode: "insensitive" },
          ...(input.id ? { id: { not: input.id } } : {}),
        },
        select: { id: true },
      })
      if (clash)
        throw new ActionError("A folder with this name is already here.")
      if (input.id) {
        await tx.mediaFolder.update({
          where: { id: input.id },
          data: { name: input.name },
        })
        return { id: input.id }
      }
      const f = await tx.mediaFolder.create({
        data: { tenantId: ctx.tenantId, name: input.name, parentId },
      })
      return { id: f.id }
    },
    raw,
  )
}

export function deleteFolderFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: z.object({ id: z.string().min(1) }),
      ...write,
      audit: (input) => ({
        action: "delete",
        module: "lms",
        recordType: "media_folder",
        recordId: input.id,
        summary: "Deleted a media folder",
      }),
    },
    async ({ tx }, input) => {
      await requireLibrary(ctx)
      const [items, children] = await Promise.all([
        tx.mediaItem.count({ where: { folderId: input.id } }),
        tx.mediaFolder.count({ where: { parentId: input.id } }),
      ])
      if (items || children)
        throw new ActionError("Empty the folder before deleting it.")
      await tx.mediaFolder.deleteMany({ where: { id: input.id } })
      return { id: input.id }
    },
    raw,
  )
}

const uploadSchema = z.object({
  folderId: z.string().min(1, "Pick a folder first."),
  title: z.string().trim().max(200).optional().default(""),
  tags: z.string().max(400).optional().default(""),
  file: z.instanceof(File, { message: "Choose a file." }),
})

export async function uploadMediaFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string; title: string }>> {
  const parsed = uploadSchema.safeParse(raw)
  if (!parsed.success)
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Choose a file.",
    }
  const input = parsed.data
  if (!(await mayUse(ctx)))
    return { ok: false, error: "You don't have permission to do this." }
  const ext = input.file.name.split(".").pop()?.toLowerCase() ?? ""
  const kind = kindOf[ext]
  if (!kind)
    return {
      ok: false,
      error:
        "Upload a PDF, image or slides. Add videos to a lesson as a YouTube or Vimeo link.",
    }
  const tags = [
    ...new Set(
      input.tags
        .split(",")
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean),
    ),
  ]
  if (tags.length > 10 || tags.some((t) => t.length > 30))
    return { ok: false, error: "Use up to ten short tags." }
  const folder = await ctx.db.mediaFolder.findFirst({
    where: { id: input.folderId },
    select: { id: true },
  })
  if (!folder) return { ok: false, error: "This folder no longer exists." }

  let stored
  try {
    stored = await uploadFile(ctx, { area: "media", file: input.file })
  } catch (e) {
    if (e instanceof FileRefused) return { ok: false, error: e.message }
    throw e
  }
  const title = (input.title || stored.name).slice(0, 200)
  const result = await runAction(
    ctx,
    {
      input: z.object({}),
      ...write,
      audit: (_i, r: { id: string; title: string }) => ({
        action: "create",
        module: "lms",
        recordType: "media_item",
        recordId: r.id,
        summary: `Uploaded “${r.title}” to the media library`,
      }),
    },
    async ({ tx }) => {
      const item = await tx.mediaItem.create({
        data: {
          tenantId: ctx.tenantId,
          folderId: folder.id,
          title,
          kind,
          sizeBytes: stored.size,
          fileKey: stored.key,
          tags,
        },
      })
      return { id: item.id, title }
    },
    {},
  )
  if (!result.ok) await deleteFile(stored.key)
  return result
}

export async function deleteMediaFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ title: string }>> {
  let key = ""
  const r = await runAction(
    ctx,
    {
      input: z.object({ id: z.string().min(1) }),
      ...write,
      audit: (input, d: { title: string }) => ({
        action: "delete",
        module: "lms",
        recordType: "media_item",
        recordId: input.id,
        summary: `Deleted “${d.title}” from the media library`,
      }),
    },
    async ({ tx }, input) => {
      await requireLibrary(ctx)
      const item = await tx.mediaItem.findFirst({ where: { id: input.id } })
      if (!item) throw new ActionError("This file no longer exists.")
      const lesson = await tx.lesson.findFirst({
        where: { fileKey: item.fileKey },
        select: { title: true },
      })
      if (lesson)
        throw new ActionError(
          `The lesson “${lesson.title}” uses this file. Change the lesson first.`,
        )
      await tx.mediaItem.delete({ where: { id: item.id } })
      key = item.fileKey
      return { title: item.title }
    },
    raw,
  )
  if (r.ok && key) await deleteFile(key)
  return r
}

/** Whoever uses the library, and whoever may open a lesson the file is in. */
export async function canReadMediaFile(
  ctx: Context,
  key: string,
): Promise<boolean> {
  if (!(await mayUse(ctx))) return canReadLessonFile(ctx, key)
  const item = await ctx.db.mediaItem.findFirst({
    where: { fileKey: key },
    select: { id: true },
  })
  return !!item
}
