import "server-only"
import { z } from "zod"
import type {
  CompletionRule as DbCompletion,
  LessonType as DbLessonType,
  ReleaseKind,
} from "@/generated/prisma/enums"
import {
  completionRules,
  fileSize,
  lessonTypes,
  materialKinds,
  prerequisiteLoop,
  type CompletionRule,
  type CourseMaterial,
  type Lesson,
  type LessonType,
  type Release,
} from "@/lib/lms-rules"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantTx } from "@/server/db/tenant-scope"
import {
  AccessError,
  requireModule,
  requirePermission,
  requireViewer,
} from "@/server/guards/guards"
import { parseKey } from "@/server/storage/rules"
import {
  deleteFile,
  FileRefused,
  uploadFile,
  type StoredFile,
} from "@/server/storage/storage"
import { assertEditsCourse, contentScope, enrolledCourseIds } from "./scope"

// Course content: modules (the course's units) holding ordered lessons, each
// lesson's release and completion rules, and the course's resource library.
// Lessons belong to the course and are shared by every batch of it.

const iso = (d: Date) => d.toISOString().slice(0, 10)
const seated = { status: { not: "CANCELLED" as const } }

const typeToDb = {
  Video: "VIDEO",
  Reading: "READING",
  File: "FILE",
  Link: "LINK",
  Audio: "AUDIO",
  Embed: "EMBED",
  Package: "PACKAGE",
  Live: "LIVE",
  Assignment: "ASSIGNMENT",
  Quiz: "QUIZ",
} as const satisfies Record<LessonType, DbLessonType>
const typeFromDb = Object.fromEntries(
  Object.entries(typeToDb).map(([k, v]) => [v, k]),
) as Record<DbLessonType, LessonType>

const releaseToDb = {
  Immediately: "IMMEDIATELY",
  "On date": "ON_DATE",
  "After previous": "AFTER_PREVIOUS",
} as const satisfies Record<Release["kind"], ReleaseKind>

const completionToDb = {
  Viewed: "VIEWED",
  "Time spent": "TIME_SPENT",
  "Quiz passed": "QUIZ_PASSED",
} as const satisfies Record<CompletionRule, DbCompletion>
const completionFromDb = Object.fromEntries(
  Object.entries(completionToDb).map(([k, v]) => [v, k]),
) as Record<DbCompletion, CompletionRule>

/** Lesson types that point at a web address. */
const urlTypes: LessonType[] = ["Video", "Link", "Audio", "Embed"]

export type ContentCourse = { id: string; name: string; units: string[] }

/** Courses whose content the viewer manages (all for admins, taught ones for trainers). */
export async function contentCourses(ctx: Context): Promise<ContentCourse[]> {
  await requirePermission(ctx, "lessons", "view")
  const scope = await contentScope(ctx)
  const rows = await ctx.db.course.findMany({
    where: {
      status: { not: "ARCHIVED" },
      ...(scope ? { id: { in: scope } } : {}),
    },
    select: { id: true, name: true, units: true },
    orderBy: { name: "asc" },
  })
  return rows.map((c) => ({ ...c, units: c.units as string[] }))
}

/** Lessons of courses, in module order, with their rules and completion share. */
export async function lessonsFor(
  db: Context["db"] | TenantTx,
  courseIds: string[],
  options: { publishedOnly?: boolean } = {},
): Promise<Lesson[]> {
  if (!courseIds.length) return []
  const [courses, rows] = await Promise.all([
    db.course.findMany({
      where: { id: { in: courseIds } },
      select: { id: true, units: true },
    }),
    db.lesson.findMany({
      where: {
        courseId: { in: courseIds },
        ...(options.publishedOnly ? { published: true } : {}),
      },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
      include: { _count: { select: { progress: true } } },
    }),
  ])
  const ids = rows.map((l) => l.id)
  const [rules, prereqs, enrolled] = await Promise.all([
    db.lessonRule.findMany({ where: { lessonId: { in: ids } } }),
    db.lessonPrerequisite.findMany({ where: { lessonId: { in: ids } } }),
    Promise.all(
      courseIds.map(async (courseId) => [
        courseId,
        await db.enrolment.count({ where: { ...seated, batch: { courseId } } }),
      ]),
    ).then((pairs) => new Map(pairs as [string, number][])),
  ])
  const ruleOf = new Map(rules.map((r) => [r.lessonId, r]))
  const unitOrder = new Map(
    courses.map((c) => [c.id, c.units as string[]] as const),
  )

  const lessons = rows.map((l): Lesson => {
    const rule = ruleOf.get(l.id)
    const students = enrolled.get(l.courseId) ?? 0
    return {
      id: l.id,
      courseId: l.courseId,
      module: l.module,
      title: l.title,
      type: typeFromDb[l.type],
      length: l.duration || "—",
      published: l.published,
      completion: students
        ? Math.round((l._count.progress / students) * 100)
        : 0,
      body: l.body ?? undefined,
      url: l.url ?? undefined,
      fileKey: l.fileKey ?? undefined,
      release:
        rule?.releaseKind === "ON_DATE" && rule.releaseDate
          ? { kind: "On date", date: iso(rule.releaseDate) }
          : rule?.releaseKind === "AFTER_PREVIOUS"
            ? { kind: "After previous" }
            : undefined,
      prerequisiteIds: prereqs
        .filter((p) => p.lessonId === l.id)
        .map((p) => p.requiresLessonId),
      minutes: rule?.minutes ?? undefined,
      completeWhen: rule ? completionFromDb[rule.completion] : undefined,
      quizIds: rule?.quizIds.length ? rule.quizIds : undefined,
    }
  })
  // Modules follow the course's unit order; lessons keep their position.
  const rank = (l: Lesson) => {
    const i = unitOrder.get(l.courseId)?.indexOf(l.module) ?? -1
    return i < 0 ? Number.MAX_SAFE_INTEGER : i
  }
  return lessons
    .map((l, i) => ({ l, i }))
    .sort(
      (a, b) =>
        a.l.courseId.localeCompare(b.l.courseId) ||
        rank(a.l) - rank(b.l) ||
        a.i - b.i,
    )
    .map((x) => x.l)
}

export async function materialsFor(
  db: Context["db"],
  courseIds: string[],
): Promise<CourseMaterial[]> {
  if (!courseIds.length) return []
  const rows = await db.material.findMany({
    where: { courseId: { in: courseIds } },
    orderBy: { uploadedAt: "desc" },
  })
  return rows.map((m) => ({
    id: m.id,
    courseId: m.courseId,
    title: m.title,
    kind: m.kind,
    size: fileSize(m.sizeBytes),
    updated: iso(m.uploadedAt),
    fileKey: m.fileKey,
  }))
}

export type CourseQuiz = { id: string; courseId: string; label: string }

/** Quizzes of the courses' batches, to choose what finishes a lesson. */
export async function courseQuizzes(
  ctx: Context,
  courseIds: string[],
): Promise<CourseQuiz[]> {
  if (!courseIds.length) return []
  const rows = await ctx.db.quiz.findMany({
    where: { batch: { courseId: { in: courseIds } } },
    orderBy: [{ batch: { code: "asc" } }, { opensAt: "asc" }],
    select: {
      id: true,
      title: true,
      batch: { select: { code: true, courseId: true } },
    },
  })
  return rows.map((q) => ({
    id: q.id,
    courseId: q.batch.courseId,
    label: `${q.title} (${q.batch.code})`,
  }))
}

/** Every lesson and material of the courses the viewer manages. */
export async function contentFor(ctx: Context, courses: ContentCourse[]) {
  const ids = courses.map((c) => c.id)
  const [lessons, materials] = await Promise.all([
    lessonsFor(ctx.db, ids),
    materialsFor(ctx.db, ids),
  ])
  return { lessons, materials }
}

// ---------- Saves ----------

const write = {
  module: "lms" as const,
  // Trainers hold "own" access; assertEditsCourse checks the course and switch.
  permission: { module: "lessons" as const, level: "view" as const },
}

const text = (max: number) => z.string().trim().max(max)

export const lessonSchema = z.object({
  id: z.string().optional(),
  courseId: z.string().min(1),
  module: z.string().trim().min(1, "Pick a module."),
  title: text(200).min(3, "Enter a title of at least 3 letters."),
  type: z.enum(lessonTypes as [LessonType, ...LessonType[]]),
  duration: text(20).optional().default(""),
  url: text(255).optional().default(""),
  body: z.string().max(50_000).optional().default(""),
  fileKey: text(255).optional().default(""),
})

async function lessonOrThrow(tx: TenantTx, id: string) {
  const lesson = await tx.lesson.findFirst({ where: { id } })
  if (!lesson) throw new ActionError("This lesson no longer exists.")
  return lesson
}

/** Deletes a lesson's own file; a media library file belongs to the library. */
async function dropLessonFile(key: string | null) {
  if (key && parseKey(key)?.area === "lesson") await deleteFile(key)
}

/** Numbers a module's lessons 1, 2, 3… in their current order. */
async function renumber(tx: TenantTx, courseId: string, module: string) {
  const rows = await tx.lesson.findMany({
    where: { courseId, module },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    select: { id: true, position: true },
  })
  for (const [i, row] of rows.entries())
    if (row.position !== i + 1)
      await tx.lesson.update({
        where: { id: row.id },
        data: { position: i + 1 },
      })
  return rows.map((r) => r.id)
}

export function saveLessonFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: lessonSchema,
      ...write,
      audit: (input, r: { id: string; created: boolean }) => ({
        action: r.created ? "create" : "update",
        module: "lessons",
        recordType: "lesson",
        recordId: r.id,
        summary: `${r.created ? "Added" : "Edited"} lesson “${input.title}”`,
      }),
    },
    async ({ tx }, input) => {
      await assertEditsCourse(ctx, input.courseId)
      const course = await tx.course.findFirst({
        where: { id: input.courseId },
        select: { units: true },
      })
      if (!course) throw new ActionError("This course no longer exists.")
      if (!(course.units as string[]).includes(input.module))
        throw new ActionError("Pick one of the course's modules.", {
          module: ["Pick one of the course's modules."],
        })
      if (input.type === "Package")
        throw new ActionError(
          "SCORM, xAPI and H5P packages are coming later. Use a file or a link for now.",
        )
      if (urlTypes.includes(input.type) && !/^https?:\/\/\S+$/i.test(input.url))
        throw new ActionError("Enter a web address starting with https://.", {
          url: ["Enter a web address starting with https://."],
        })
      if (input.type === "Reading" && !input.body.trim())
        throw new ActionError("Write the reading text.", {
          body: ["Write the reading text."],
        })
      if (input.type === "File") {
        const key = parseKey(input.fileKey)
        // A file of its own, or one from the media library.
        const known =
          key?.tenantId === ctx.tenantId &&
          (key.area === "lesson" ||
            (key.area === "media" &&
              !!(await tx.mediaItem.findFirst({
                where: { fileKey: input.fileKey },
                select: { id: true },
              }))))
        if (!known)
          throw new ActionError("Upload the lesson's file.", {
            fileKey: ["Upload the lesson's file."],
          })
      }
      const data = {
        title: input.title,
        type: typeToDb[input.type],
        duration: input.duration || null,
        url: urlTypes.includes(input.type) ? input.url : null,
        body: input.type === "Reading" ? input.body : null,
        fileKey: input.type === "File" ? input.fileKey : null,
      }

      if (input.id) {
        const lesson = await lessonOrThrow(tx, input.id)
        if (lesson.courseId !== input.courseId)
          throw new ActionError("This lesson belongs to another course.")
        const moved = lesson.module !== input.module
        await tx.lesson.update({
          where: { id: lesson.id },
          data: {
            ...data,
            module: input.module,
            ...(moved ? { position: 10_000 } : {}),
          },
        })
        if (moved) {
          await renumber(tx, lesson.courseId, lesson.module)
          await renumber(tx, lesson.courseId, input.module)
        }
        if (lesson.fileKey !== data.fileKey)
          await dropLessonFile(lesson.fileKey)
        return { id: lesson.id, created: false }
      }

      const last = await tx.lesson.aggregate({
        where: { courseId: input.courseId, module: input.module },
        _max: { position: true },
      })
      const lesson = await tx.lesson.create({
        data: {
          ...data,
          tenantId: ctx.tenantId,
          courseId: input.courseId,
          module: input.module,
          position: (last._max.position ?? 0) + 1,
          published: false,
        },
      })
      return { id: lesson.id, created: true }
    },
    raw,
  )
}

export function setLessonPublishedFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: z.object({ id: z.string().min(1), published: z.boolean() }),
      ...write,
      audit: (input, r: { title: string }) => ({
        action: "update",
        module: "lessons",
        recordType: "lesson",
        recordId: input.id,
        summary: `${input.published ? "Published" : "Unpublished"} lesson “${r.title}”`,
      }),
    },
    async ({ tx }, input) => {
      const lesson = await lessonOrThrow(tx, input.id)
      await assertEditsCourse(ctx, lesson.courseId)
      await tx.lesson.update({
        where: { id: lesson.id },
        data: { published: input.published },
      })
      return { title: lesson.title }
    },
    raw,
  )
}

export function moveLessonFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: z.object({
        id: z.string().min(1),
        direction: z.enum(["up", "down"]),
      }),
      ...write,
    },
    async ({ tx }, input) => {
      const lesson = await lessonOrThrow(tx, input.id)
      await assertEditsCourse(ctx, lesson.courseId)
      const order = await renumber(tx, lesson.courseId, lesson.module)
      const i = order.indexOf(lesson.id)
      const j = input.direction === "up" ? i - 1 : i + 1
      if (j < 0 || j >= order.length) return { moved: false }
      await tx.lesson.update({
        where: { id: order[i]! },
        data: { position: j + 1 },
      })
      await tx.lesson.update({
        where: { id: order[j]! },
        data: { position: i + 1 },
      })
      return { moved: true }
    },
    raw,
  )
}

export function deleteLessonFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: z.object({ id: z.string().min(1) }),
      ...write,
      audit: (input, r: { title: string }) => ({
        action: "delete",
        module: "lessons",
        recordType: "lesson",
        recordId: input.id,
        summary: `Deleted lesson “${r.title}”`,
      }),
    },
    async ({ tx }, input) => {
      const lesson = await lessonOrThrow(tx, input.id)
      await assertEditsCourse(ctx, lesson.courseId)
      const [done, viewed] = await Promise.all([
        tx.lessonProgress.count({ where: { lessonId: lesson.id } }),
        tx.lessonView.count({ where: { lessonId: lesson.id } }),
      ])
      if (done || viewed)
        throw new ActionError(
          "Students have started this lesson. Unpublish it instead.",
        )
      await tx.lessonRule.deleteMany({ where: { lessonId: lesson.id } })
      await tx.lessonPrerequisite.deleteMany({
        where: {
          OR: [{ lessonId: lesson.id }, { requiresLessonId: lesson.id }],
        },
      })
      await tx.lesson.delete({ where: { id: lesson.id } })
      await renumber(tx, lesson.courseId, lesson.module)
      await dropLessonFile(lesson.fileKey)
      return { title: lesson.title }
    },
    raw,
  )
}

export const lessonRuleSchema = z.object({
  lessonId: z.string().min(1),
  release: z.enum(["Immediately", "On date", "After previous"]),
  releaseDate: z
    .union([z.iso.date(), z.literal("")])
    .optional()
    .default(""),
  prerequisiteIds: z.array(z.string().min(1)).max(50).default([]),
  minutes: z.number().int().min(1).max(999).nullable().default(null),
  completeWhen: z.enum(
    completionRules as [CompletionRule, ...CompletionRule[]],
  ),
  quizIds: z.array(z.string().min(1)).max(50).default([]),
})

export function saveLessonRuleFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: lessonRuleSchema,
      ...write,
      audit: (input, r: { title: string }) => ({
        action: "update",
        module: "lessons",
        recordType: "lesson",
        recordId: input.lessonId,
        summary: `Changed the settings of lesson “${r.title}”`,
      }),
    },
    async ({ tx }, input) => {
      const lesson = await lessonOrThrow(tx, input.lessonId)
      await assertEditsCourse(ctx, lesson.courseId)
      if (input.release === "On date" && !input.releaseDate)
        throw new ActionError("Pick the release date.", {
          releaseDate: ["Pick the release date."],
        })
      if (input.completeWhen === "Time spent" && !input.minutes)
        throw new ActionError("Enter the minutes a student must spend.", {
          minutes: ["Enter the minutes a student must spend."],
        })

      const quizIds =
        input.completeWhen === "Quiz passed" ? [...new Set(input.quizIds)] : []
      if (input.completeWhen === "Quiz passed") {
        const found = await tx.quiz.count({
          where: {
            id: { in: quizIds },
            batch: { courseId: lesson.courseId },
          },
        })
        if (!quizIds.length || found !== quizIds.length)
          throw new ActionError("Choose the quiz a student must pass.", {
            quizIds: ["Choose the quiz a student must pass."],
          })
      }

      const prerequisiteIds = [...new Set(input.prerequisiteIds)]
      const siblings = await tx.lesson.findMany({
        where: { courseId: lesson.courseId },
        select: { id: true },
      })
      const ids = new Set(siblings.map((s) => s.id))
      if (prerequisiteIds.some((id) => id === lesson.id || !ids.has(id)))
        throw new ActionError("Pick prerequisites from this course's lessons.")
      const links = await tx.lessonPrerequisite.findMany({
        where: { lessonId: { in: [...ids] } },
      })
      const edges = new Map<string, string[]>()
      for (const l of links)
        edges.set(l.lessonId, [
          ...(edges.get(l.lessonId) ?? []),
          l.requiresLessonId,
        ])
      if (prerequisiteLoop(lesson.id, prerequisiteIds, edges))
        throw new ActionError(
          "These prerequisites make a loop: a lesson would need itself.",
        )

      const rule = {
        releaseKind: releaseToDb[input.release],
        releaseDate:
          input.release === "On date" ? new Date(input.releaseDate) : null,
        completion: completionToDb[input.completeWhen],
        minutes: input.minutes,
        quizIds,
      }
      await tx.lessonRule.upsert({
        where: { lessonId: lesson.id },
        create: { ...rule, tenantId: ctx.tenantId, lessonId: lesson.id },
        update: rule,
      })
      await tx.lessonPrerequisite.deleteMany({
        where: { lessonId: lesson.id },
      })
      if (prerequisiteIds.length)
        await tx.lessonPrerequisite.createMany({
          data: prerequisiteIds.map((requiresLessonId) => ({
            tenantId: ctx.tenantId,
            lessonId: lesson.id,
            requiresLessonId,
          })),
        })
      return { title: lesson.title }
    },
    raw,
  )
}

// ---------- Files ----------

const fileInput = z.instanceof(File, { message: "Choose a file." })

/**
 * Stores a file for a course the viewer edits. Runs outside a database
 * transaction: a slow upload can outlast a transaction's time limit.
 */
async function uploadForCourse(
  ctx: Context,
  area: "lesson" | "material",
  courseId: string,
  file: File,
): Promise<ActionResult<StoredFile>> {
  try {
    requireViewer(ctx)
    requireModule(ctx, "lms")
    await assertEditsCourse(ctx, courseId)
    return { ok: true, data: await uploadFile(ctx, { area, file }) }
  } catch (e) {
    if (e instanceof AccessError || e instanceof FileRefused)
      return { ok: false, error: e.message }
    throw e
  }
}

const uploadSchema = z.object({ courseId: z.string().min(1), file: fileInput })

/** Uploads a File lesson's file; its key is then saved with the lesson. */
export async function uploadLessonFileFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<StoredFile>> {
  const parsed = uploadSchema.safeParse(raw)
  if (!parsed.success) return { ok: false, error: "Choose a file to upload." }
  return uploadForCourse(ctx, "lesson", parsed.data.courseId, parsed.data.file)
}

const materialSchema = uploadSchema.extend({
  kind: z.enum(materialKinds),
  title: text(200).optional().default(""),
})

/** Adds a file to a course's resource library. */
export async function uploadMaterialFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string; title: string }>> {
  const parsed = materialSchema.safeParse(raw)
  if (!parsed.success) return { ok: false, error: "Choose a file to upload." }
  const input = parsed.data
  const stored = await uploadForCourse(
    ctx,
    "material",
    input.courseId,
    input.file,
  )
  if (!stored.ok) return stored
  const { key, name, size } = stored.data
  const title = (input.title || name).slice(0, 200)

  const result = await runAction(
    ctx,
    {
      input: z.object({}),
      ...write,
      audit: (_i, r: { id: string; title: string }) => ({
        action: "create",
        module: "lessons",
        recordType: "material",
        recordId: r.id,
        summary: `Uploaded “${title}” to the resource library`,
      }),
    },
    async ({ tx }) => {
      const m = await tx.material.create({
        data: {
          tenantId: ctx.tenantId,
          courseId: input.courseId,
          title,
          kind: input.kind,
          fileKey: key,
          sizeBytes: size,
          uploadedBy: ctx.viewer!.membershipId,
        },
      })
      return { id: m.id, title }
    },
    {},
  )
  if (!result.ok) await deleteFile(key)
  return result
}

export function deleteMaterialFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: z.object({ id: z.string().min(1) }),
      ...write,
      audit: (input, r: { title: string }) => ({
        action: "delete",
        module: "lessons",
        recordType: "material",
        recordId: input.id,
        summary: `Removed “${r.title}” from the resource library`,
      }),
    },
    async ({ tx }, input) => {
      const m = await tx.material.findFirst({ where: { id: input.id } })
      if (!m) throw new ActionError("This file was already removed.")
      await assertEditsCourse(ctx, m.courseId)
      await tx.material.delete({ where: { id: m.id } })
      await deleteFile(m.fileKey)
      return { title: m.title }
    },
    raw,
  )
}

// ---------- Who may read content files ----------

/** Course editors, and students on the course once the lesson is published. */
export async function canReadLessonFile(
  ctx: Context,
  key: string,
): Promise<boolean> {
  // A media library file can be in several lessons; one the viewer may open
  // is enough.
  const lessons = await ctx.db.lesson.findMany({
    where: { fileKey: key },
    select: { courseId: true, published: true },
  })
  for (const l of lessons)
    if (await mayReadCourse(ctx, l.courseId, l.published)) return true
  return false
}

/** Course editors and students on the course. */
export async function canReadMaterialFile(
  ctx: Context,
  key: string,
): Promise<boolean> {
  const m = await ctx.db.material.findFirst({
    where: { fileKey: key },
    select: { courseId: true },
  })
  return !!m && (await mayReadCourse(ctx, m.courseId, true))
}

async function mayReadCourse(
  ctx: Context,
  courseId: string,
  published: boolean,
): Promise<boolean> {
  const scope = await contentScope(ctx)
  if (scope === null || scope.includes(courseId)) return true
  return published && (await enrolledCourseIds(ctx)).includes(courseId)
}
