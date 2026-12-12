import "server-only"
import { z } from "zod"
import { Prisma } from "@/generated/prisma/client"
import { formatDate } from "@/lib/time"
import { ActionError, runAction } from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantTx } from "@/server/db/tenant-scope"
import { AccessError, canDo, requirePermission } from "@/server/guards/guards"
import { enrolledCourseIds, taughtCourseIds } from "@/server/modules/lms/scope"
import type { BoardThread } from "@/components/lms/discussion-board"

// Course discussions: one forum per course (Call 1), created on the first
// post. Students never receive hidden threads or posts.

/** Courses whose forum the viewer reads: null = every course. */
async function forumScope(ctx: Context): Promise<string[] | null> {
  await requirePermission(ctx, "lessons", "view")
  if (await canDo(ctx, "lessons", "full")) return null
  if (ctx.viewer?.role === "trainer") return taughtCourseIds(ctx)
  if (ctx.viewer?.role === "student") return enrolledCourseIds(ctx)
  return []
}

async function mayModerate(ctx: Context, courseId?: string) {
  if (await canDo(ctx, "lessons", "full")) return true
  if (ctx.viewer?.role !== "trainer") return false
  return courseId ? (await taughtCourseIds(ctx)).includes(courseId) : true
}

async function assertCourse(ctx: Context, courseId: string) {
  const scope = await forumScope(ctx)
  if (scope && !scope.includes(courseId)) throw new AccessError("FORBIDDEN")
}

const when = (d: Date) =>
  formatDate(d.toISOString().slice(0, 10), { day: "numeric", month: "short" })

export type Board = {
  forums: { id: string; title: string }[]
  threads: BoardThread[]
  me: string
  myRole: "Student" | "Trainer"
  canModerate: boolean
}

export async function discussionBoard(ctx: Context): Promise<Board> {
  const scope = await forumScope(ctx)
  const canModerate = await mayModerate(ctx)
  const courses = await ctx.db.course.findMany({
    where: {
      ...(scope ? { id: { in: scope } } : { status: "ACTIVE" }),
    },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  })
  const ids = courses.map((c) => c.id)
  const threads = await ctx.db.thread.findMany({
    where: {
      forum: { courseId: { in: ids } },
      ...(canModerate ? {} : { hidden: false }),
    },
    orderBy: { createdAt: "desc" },
    include: {
      forum: { select: { courseId: true } },
      posts: {
        where: canModerate ? {} : { hidden: false },
        orderBy: { createdAt: "asc" },
      },
    },
  })
  const authorIds = [
    ...new Set(
      threads.flatMap((t) => [t.authorId, ...t.posts.map((p) => p.authorId)]),
    ),
  ]
  const users = await ctx.db.user.findMany({
    where: { id: { in: authorIds } },
    select: { id: true, name: true, role: { select: { key: true } } },
  })
  const who = new Map(users.map((u) => [u.id, u]))
  const roleOf = (id: string): "Student" | "Trainer" =>
    who.get(id)?.role.key === "student" ? "Student" : "Trainer"
  return {
    forums: courses.map((c) => ({ id: c.id, title: c.name })),
    threads: threads.map((t) => ({
      id: t.id,
      forumId: t.forum.courseId,
      title: t.title,
      authorName: who.get(t.authorId)?.name ?? "Former member",
      at: when(t.createdAt),
      hidden: t.hidden,
      acceptedPostId: t.acceptedPostId ?? undefined,
      posts: t.posts.map((p) => ({
        id: p.id,
        authorName: who.get(p.authorId)?.name ?? "Former member",
        role: roleOf(p.authorId),
        body: p.body,
        at: when(p.createdAt),
        hidden: p.hidden,
      })),
    })),
    me: ctx.viewer?.name ?? "",
    myRole: ctx.viewer?.role === "student" ? "Student" : "Trainer",
    canModerate,
  }
}

async function forumFor(tx: TenantTx, ctx: Context, courseId: string) {
  const found = await tx.forum.findFirst({ where: { courseId } })
  if (found) return found
  const course = await tx.course.findFirst({
    where: { id: courseId },
    select: { name: true },
  })
  if (!course) throw new ActionError("This course no longer exists.")
  return tx.forum.create({
    data: { tenantId: ctx.tenantId, courseId, title: course.name },
  })
}

const mentionsOf = (body: string) =>
  [...body.matchAll(/@([A-Z][\w'-]*(?: [A-Z][\w'-]*)?)/g)].map((m) => m[1]!)

const threadSchema = z.object({
  courseId: z.string().min(1),
  title: z.string().trim().min(5, "Give the question a title.").max(200),
  body: z.string().trim().min(1).max(5000),
})

export function startThreadFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: threadSchema,
      module: "lms",
      permission: { module: "lessons", level: "view" },
      audit: (input, r: { id: string }) => ({
        action: "create",
        module: "lms",
        recordType: "thread",
        recordId: r.id,
        summary: `Started discussion "${input.title}"`,
      }),
    },
    async ({ tx }, input) => {
      await assertCourse(ctx, input.courseId)
      let forum
      try {
        forum = await forumFor(tx, ctx, input.courseId)
      } catch (e) {
        if (
          e instanceof Prisma.PrismaClientKnownRequestError &&
          e.code === "P2002"
        )
          throw new ActionError("Please try again.")
        throw e
      }
      const me = ctx.viewer!.membershipId
      const thread = await tx.thread.create({
        data: {
          tenantId: ctx.tenantId,
          forumId: forum.id,
          title: input.title,
          authorId: me,
          posts: {
            create: {
              tenantId: ctx.tenantId,
              authorId: me,
              body: input.body,
              mentions: mentionsOf(input.body),
            },
          },
        },
      })
      return { id: thread.id }
    },
    raw,
  )
}

async function threadInScope(tx: TenantTx, ctx: Context, threadId: string) {
  const t = await tx.thread.findFirst({
    where: { id: threadId },
    include: { forum: { select: { courseId: true } } },
  })
  if (!t) throw new ActionError("This discussion no longer exists.")
  await assertCourse(ctx, t.forum.courseId)
  return t
}

export function replyFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: z.object({
        threadId: z.string().min(1),
        body: z.string().trim().min(1, "Write a reply.").max(5000),
      }),
      module: "lms",
      permission: { module: "lessons", level: "view" },
      audit: (input, r: { id: string }) => ({
        action: "create",
        module: "lms",
        recordType: "post",
        recordId: r.id,
        summary: `Replied in discussion ${input.threadId}`,
      }),
    },
    async ({ tx }, input) => {
      const t = await threadInScope(tx, ctx, input.threadId)
      if (t.hidden) throw new ActionError("This discussion is hidden.")
      const p = await tx.post.create({
        data: {
          tenantId: ctx.tenantId,
          threadId: t.id,
          authorId: ctx.viewer!.membershipId,
          body: input.body,
          mentions: mentionsOf(input.body),
        },
      })
      return { id: p.id }
    },
    raw,
  )
}

export function acceptAnswerFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: z.object({
        threadId: z.string().min(1),
        postId: z.string().min(1),
      }),
      module: "lms",
      permission: { module: "lessons", level: "view" },
      audit: (input) => ({
        action: "update",
        module: "lms",
        recordType: "thread",
        recordId: input.threadId,
        summary: "Marked the best answer",
      }),
    },
    async ({ tx }, input) => {
      const t = await threadInScope(tx, ctx, input.threadId)
      if (!(await mayModerate(ctx, t.forum.courseId)))
        throw new AccessError("FORBIDDEN")
      const post = await tx.post.findFirst({
        where: { id: input.postId, threadId: t.id, hidden: false },
        select: { id: true },
      })
      if (!post) throw new ActionError("This reply is not on this discussion.")
      await tx.thread.update({
        where: { id: t.id },
        data: { acceptedPostId: post.id },
      })
      return { id: t.id }
    },
    raw,
  )
}

export function setHiddenFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: z.object({
        threadId: z.string().min(1),
        postId: z.string().optional(),
        hidden: z.boolean(),
      }),
      module: "lms",
      permission: { module: "lessons", level: "view" },
      audit: (input) => ({
        action: "update",
        module: "lms",
        recordType: input.postId ? "post" : "thread",
        recordId: input.postId ?? input.threadId,
        summary: `${input.hidden ? "Hid" : "Showed"} a ${input.postId ? "reply" : "discussion"}`,
      }),
    },
    async ({ tx }, input) => {
      const t = await threadInScope(tx, ctx, input.threadId)
      if (!(await mayModerate(ctx, t.forum.courseId)))
        throw new AccessError("FORBIDDEN")
      if (input.postId) {
        const post = await tx.post.findFirst({
          where: { id: input.postId, threadId: t.id },
          select: { id: true },
        })
        if (!post) throw new ActionError("This reply no longer exists.")
        await tx.post.update({
          where: { id: post.id },
          data: { hidden: input.hidden },
        })
        if (input.hidden && t.acceptedPostId === post.id)
          await tx.thread.update({
            where: { id: t.id },
            data: { acceptedPostId: null },
          })
      } else
        await tx.thread.update({
          where: { id: t.id },
          data: { hidden: input.hidden },
        })
      return { id: t.id }
    },
    raw,
  )
}
