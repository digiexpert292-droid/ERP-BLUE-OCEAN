import "server-only"
import { z } from "zod"
import { pathProgress } from "@/lib/engagement-rules"
import { ActionError, runAction } from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import { requirePermission } from "@/server/guards/guards"
import { currentStudent } from "@/server/modules/lms/scope"
import type { PathDraft } from "@/components/lms/path-builder"

// Learning paths: desk-made chains of courses, published on save (Call 4).

export async function listPaths(ctx: Context): Promise<PathDraft[]> {
  await requirePermission(ctx, "lessons", "full")
  const rows = await ctx.db.learningPath.findMany({
    orderBy: { title: "asc" },
    include: { courses: { orderBy: { sortOrder: "asc" } } },
  })
  return rows.map((p) => ({
    id: p.id,
    title: p.title,
    description: p.description ?? "",
    certificate: p.certificateTitle,
    courses: p.courses.map((c) => ({
      courseId: c.courseId,
      required: c.required,
    })),
  }))
}

export async function pathCourses(ctx: Context) {
  await requirePermission(ctx, "lessons", "full")
  return ctx.db.course.findMany({
    where: { status: "ACTIVE" },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  })
}

const pathSchema = z
  .object({
    id: z.string().optional(),
    title: z.string().trim().min(3, "Give each path a title.").max(160),
    description: z.string().trim().max(2000),
    certificate: z
      .string()
      .trim()
      .min(3, "Name the path certificate.")
      .max(160),
    courses: z
      .array(z.object({ courseId: z.string().min(1), required: z.boolean() }))
      .min(2, "A path needs at least two courses.")
      .max(10, "A path holds up to ten courses."),
  })
  .refine(
    (p) => new Set(p.courses.map((c) => c.courseId)).size === p.courses.length,
    { message: "A course can appear only once in a path." },
  )
  .refine((p) => p.courses.some((c) => c.required), {
    message: "Mark at least one course as required.",
  })

export function savePathsFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: z.object({ paths: z.array(pathSchema).max(50) }),
      module: "lms",
      permission: { module: "lessons", level: "full" },
      audit: (input) => ({
        action: "update",
        module: "lms",
        recordType: "learning_paths",
        recordId: "all",
        summary: `Saved ${input.paths.length} learning paths`,
      }),
    },
    async ({ tx }, input) => {
      const ids = [
        ...new Set(
          input.paths.flatMap((p) => p.courses.map((c) => c.courseId)),
        ),
      ]
      const found = await tx.course.count({ where: { id: { in: ids } } })
      if (found !== ids.length)
        throw new ActionError("A course on a path no longer exists.")
      const keep = input.paths.flatMap((p) => (p.id ? [p.id] : []))
      await tx.learningPath.deleteMany({ where: { id: { notIn: keep } } })
      for (const p of input.paths) {
        const courses = p.courses.map((c, i) => ({
          courseId: c.courseId,
          required: c.required,
          sortOrder: i,
        }))
        const data = {
          title: p.title,
          description: p.description || null,
          certificateTitle: p.certificate,
          published: true,
        }
        const existing = p.id
          ? await tx.learningPath.findFirst({
              where: { id: p.id },
              select: { id: true },
            })
          : null
        if (existing)
          await tx.learningPath.update({
            where: { id: existing.id },
            data: {
              ...data,
              courses: { deleteMany: {}, create: courses },
            },
          })
        else
          await tx.learningPath.create({
            data: {
              ...data,
              tenantId: ctx.tenantId,
              courses: { create: courses },
            },
          })
      }
      return { count: input.paths.length }
    },
    raw,
  )
}

export type MyPath = PathDraft & {
  names: Record<string, string>
  done: string[]
  current: string[]
  progress: ReturnType<typeof pathProgress>
}

/** Published paths with the signed-in student's progress. */
export async function myPaths(ctx: Context): Promise<MyPath[]> {
  await requirePermission(ctx, "lessons", "view")
  const me = await currentStudent(ctx.db, ctx)
  if (!me) return []
  const [paths, places] = await Promise.all([
    ctx.db.learningPath.findMany({
      where: { published: true },
      orderBy: { title: "asc" },
      include: { courses: { orderBy: { sortOrder: "asc" } } },
    }),
    ctx.db.enrolment.findMany({
      where: { studentId: me.id, status: { not: "CANCELLED" } },
      select: { status: true, batch: { select: { courseId: true } } },
    }),
  ])
  const done = new Set(
    places.filter((p) => p.status === "COMPLETED").map((p) => p.batch.courseId),
  )
  const current = places
    .filter((p) => p.status !== "COMPLETED")
    .map((p) => p.batch.courseId)
  const courseIds = [
    ...new Set(paths.flatMap((p) => p.courses.map((c) => c.courseId))),
  ]
  const names = Object.fromEntries(
    (
      await ctx.db.course.findMany({
        where: { id: { in: courseIds } },
        select: { id: true, name: true },
      })
    ).map((c) => [c.id, c.name]),
  )
  return paths.map((p) => {
    const draft = {
      id: p.id,
      title: p.title,
      description: p.description ?? "",
      certificate: p.certificateTitle,
      courses: p.courses.map((c) => ({
        courseId: c.courseId,
        required: c.required,
      })),
    }
    return {
      ...draft,
      names,
      done: [...done],
      current,
      progress: pathProgress(draft, done),
    }
  })
}
