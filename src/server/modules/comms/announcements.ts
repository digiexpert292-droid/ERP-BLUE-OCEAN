import "server-only"
import { z } from "zod"
import { Prisma } from "@/generated/prisma/client"
import {
  AUDIENCE_ROLES,
  type Announcement,
  type Audience,
  type AudienceOptions,
  type Channel,
  type Receipt,
} from "@/lib/comms-rules"
import { portalForRole, type RoleKey } from "@/lib/rbac"
import { campusClock, campusInstant } from "@/lib/time"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import { forTenant, type TenantTx } from "@/server/db/tenant-scope"
import { AccessError, accessLevel, canDo } from "@/server/guards/guards"
import { taughtBatchIds, trainerSwitchOn } from "@/server/modules/lms/scope"
import { deliverAfterCommit, notifyUsers } from "./deliver"
import { runSelfAction } from "./self-action"

// Announcements to everyone, a role, a course or a batch. Recipients are
// fixed when it is sent: each gets a portal notification whose link ends in
// `#a=<id>`, which is also how "addressed to me" and the recipient count are
// worked out. A trainer posts only to batches they teach.

const STAFF_EXCLUDED: RoleKey[] = ["student", "trainer", "parent"]
const roleKeyFor = {
  Students: "student",
  Trainers: "trainer",
  Parents: "parent",
} as const

const marker = (id: string) => `#a=${id}`
const at = (d: Date) => {
  const c = campusClock(d)
  return `${c.date} ${c.time}`
}

const kindFromDb = {
  EVERYONE: "Everyone",
  ROLE: "Role",
  COURSE: "Course",
  BATCH: "Batch",
} as const
const kindToDb = {
  Everyone: "EVERYONE",
  Role: "ROLE",
  Course: "COURSE",
  Batch: "BATCH",
} as const
const statusFromDb = {
  DRAFT: "Draft",
  SCHEDULED: "Scheduled",
  SENT: "Sent",
} as const

const channelsOf = (v: unknown): Channel[] =>
  Array.isArray(v) ? (v as Channel[]) : ["Portal"]

/**
 * Students who still hold the place. Someone who finished is left out, unless
 * the whole batch is over and the notice is for that batch.
 */
const stillOn = {
  OR: [
    { status: { in: ["PENDING_PAYMENT" as const, "ACTIVE" as const] } },
    {
      status: "COMPLETED" as const,
      batch: { status: "COMPLETED" as const },
    },
  ],
}

/** Login ids of these batches' students, their portal parents and the trainers. */
async function batchPeople(tx: TenantTx, batchIds: string[]) {
  const trainers = await tx.batchTrainer.findMany({
    where: {
      batchId: { in: batchIds },
      trainer: { user: { status: "ACTIVE" } },
    },
    select: { trainer: { select: { userId: true } } },
  })
  const places = await tx.enrolment.findMany({
    where: { batchId: { in: batchIds }, ...stillOn },
    select: {
      student: {
        select: {
          userId: true,
          guardians: {
            where: { portalAccess: true },
            select: { guardian: { select: { userId: true } } },
          },
        },
      },
    },
  })
  return [
    ...places.flatMap((p) => [
      p.student.userId,
      ...p.student.guardians.map((g) => g.guardian.userId),
    ]),
    ...trainers.map((t) => t.trainer.userId),
  ]
}

/** The user ids an audience reaches, inside this institute only. */
export async function resolveAudience(
  tx: TenantTx,
  audience: Audience,
): Promise<string[]> {
  let ids: (string | null)[] = []
  const active = { status: "ACTIVE" as const }
  if (audience.kind === "Everyone") {
    ids = (await tx.user.findMany({ where: active, select: { id: true } })).map(
      (u) => u.id,
    )
  } else if (audience.kind === "Role") {
    const where =
      audience.value === "Staff"
        ? { ...active, role: { key: { notIn: STAFF_EXCLUDED } } }
        : { ...active, role: { key: roleKeyFor[audience.value] } }
    ids = (await tx.user.findMany({ where, select: { id: true } })).map(
      (u) => u.id,
    )
  } else if (audience.kind === "Course") {
    const batches = await tx.batch.findMany({
      where: { courseId: audience.value, status: { not: "COMPLETED" } },
      select: { id: true },
    })
    ids = await batchPeople(
      tx,
      batches.map((b) => b.id),
    )
  } else {
    ids = await batchPeople(tx, [audience.value])
  }
  return [...new Set(ids.filter((id): id is string => !!id))]
}

const homeFor = (role: RoleKey) => {
  const portal = portalForRole(role)
  if (portal === "student") return "/student"
  if (portal === "parent") return "/parent/circulars"
  if (portal === "trainer") return "/trainer/announcements"
  return "/admin/announcements"
}

/** Sends one announcement inside the caller's transaction. */
async function deliver(
  tx: TenantTx,
  a: {
    id: string
    title: string
    body: string
    audience: Audience
    channels: Channel[]
  },
): Promise<string[]> {
  const userIds = await resolveAudience(tx, a.audience)
  if (!userIds.length) return []
  const users = await tx.user.findMany({
    where: { id: { in: userIds } },
    select: { id: true, role: { select: { key: true } } },
  })
  const byHome = new Map<string, string[]>()
  for (const u of users) {
    const home = homeFor(u.role.key as RoleKey)
    byHome.set(home, [...(byHome.get(home) ?? []), u.id])
  }
  const outbox: string[] = []
  for (const [home, ids] of byHome)
    outbox.push(
      ...(await notifyUsers(tx, {
        userIds: ids,
        type: "Announcement",
        title: a.title,
        detail: a.body.slice(0, 200),
        link: `${home}${marker(a.id)}`,
        channels: [...new Set<Channel>(["Portal", ...a.channels])],
        email: { subject: a.title, body: a.body },
        source: "announcement",
        sourceId: a.id,
      })),
    )
  return outbox
}

type Row = Prisma.AnnouncementGetPayload<{
  include: {
    author: { select: { name: true } }
    _count: { select: { reads: true } }
  }
}>

async function toAnnouncements(ctx: Context, rows: Row[]) {
  const courseIds = rows.filter((r) => r.audience === "COURSE")
  const batchIds = rows.filter((r) => r.audience === "BATCH")
  const [courses, batches, counts] = await Promise.all([
    ctx.db.course.findMany({
      where: { id: { in: courseIds.map((r) => r.audienceRef!) } },
      select: { id: true, name: true },
    }),
    ctx.db.batch.findMany({
      where: { id: { in: batchIds.map((r) => r.audienceRef!) } },
      select: { id: true, code: true },
    }),
    Promise.all(
      rows.map((r) =>
        r.status === "SENT"
          ? ctx.db.notification.count({
              where: { link: { endsWith: marker(r.id) } },
            })
          : 0,
      ),
    ),
  ])
  const names = new Map([
    ...courses.map((c) => [c.id, c.name] as const),
    ...batches.map((b) => [b.id, b.code] as const),
  ])
  return rows.map((r, i): Announcement => {
    const kind = kindFromDb[r.audience]
    const audience = (
      kind === "Everyone" ? { kind } : { kind, value: r.audienceRef ?? "" }
    ) as Audience
    return {
      id: r.id,
      title: r.title,
      body: r.body,
      author: r.author.name,
      authorId: r.authorId,
      audience,
      audienceName:
        kind === "Everyone"
          ? "Everyone"
          : kind === "Role"
            ? (r.audienceRef ?? "")
            : (names.get(r.audienceRef ?? "") ?? "Removed"),
      channels: channelsOf(r.channels),
      pinned: r.pinned,
      status: statusFromDb[r.status],
      sendAt: at(r.sendAt ?? r.createdAt),
      recipients: counts[i]!,
      reads: r._count.reads,
    }
  })
}

const include = {
  author: { select: { name: true } },
  _count: { select: { reads: true } },
} as const

/** Ids of announcements sent to the viewer. */
async function receivedIds(ctx: Context): Promise<string[]> {
  const rows = await ctx.db.notification.findMany({
    where: {
      userId: ctx.viewer!.membershipId,
      type: "Announcement",
      link: { contains: "#a=" },
    },
    select: { link: true },
  })
  return rows.map((r) => r.link!.split("#a=")[1]!).filter(Boolean)
}

/** Role audience a viewer belongs to, as stored on the announcement. */
const audienceRoleFor = (role: RoleKey) =>
  role === "student"
    ? "Students"
    : role === "parent"
      ? "Parents"
      : role === "trainer"
        ? "Trainers"
        : "Staff"

/**
 * Sent announcements whose audience covers the viewer today. Recipients are
 * fixed at send time, so without this a parent or student whose login came
 * later would never see earlier notices meant for them.
 */
async function audienceMatch(ctx: Context) {
  const viewer = ctx.viewer!
  const select = {
    batchId: true,
    batch: { select: { courseId: true, status: true } },
  } as const
  const places =
    viewer.role === "student"
      ? await ctx.db.enrolment.findMany({
          where: { ...stillOn, student: { userId: viewer.membershipId } },
          select,
        })
      : viewer.role === "parent"
        ? await ctx.db.enrolment.findMany({
            where: {
              ...stillOn,
              student: {
                guardians: {
                  some: {
                    portalAccess: true,
                    guardian: { userId: viewer.membershipId },
                  },
                },
              },
            },
            select,
          })
        : viewer.role === "trainer"
          ? await ctx.db.batchTrainer.findMany({
              where: { trainer: { userId: viewer.membershipId } },
              select,
            })
          : []
  return [
    { audience: "EVERYONE" as const },
    { audience: "ROLE" as const, audienceRef: audienceRoleFor(viewer.role) },
    {
      audience: "BATCH" as const,
      audienceRef: { in: places.map((p) => p.batchId) },
    },
    {
      audience: "COURSE" as const,
      audienceRef: {
        in: places
          .filter((p) => p.batch.status !== "COMPLETED")
          .map((p) => p.batch.courseId),
      },
    },
  ]
}

/**
 * The desk sees every announcement; anyone else sees those they wrote plus
 * Sent ones addressed to them. Pinned first, newest first.
 */
export async function listAnnouncements(ctx: Context): Promise<Announcement[]> {
  if (!ctx.viewer || !(await canDo(ctx, "announcements", "view"))) return []
  const desk = await canDo(ctx, "announcements", "full")
  const where = desk
    ? {}
    : {
        OR: [
          { authorId: ctx.viewer.membershipId },
          { id: { in: await receivedIds(ctx) }, status: "SENT" as const },
          { status: "SENT" as const, OR: await audienceMatch(ctx) },
        ],
      }
  const rows = await ctx.db.announcement.findMany({
    where,
    include,
    orderBy: [{ pinned: "desc" }, { sendAt: "desc" }, { createdAt: "desc" }],
  })
  return toAnnouncements(ctx, rows)
}

/** Who received an announcement and when they read it (author or desk). */
export async function readReceipts(
  ctx: Context,
  id: string,
): Promise<Receipt[]> {
  if (!ctx.viewer) return []
  const a = await ctx.db.announcement.findFirst({
    where: { id },
    select: { authorId: true },
  })
  if (!a) return []
  if (
    a.authorId !== ctx.viewer.membershipId &&
    !(await canDo(ctx, "announcements", "full"))
  )
    throw new AccessError("FORBIDDEN")
  const [sent, reads] = await Promise.all([
    ctx.db.notification.findMany({
      where: { link: { endsWith: marker(id) } },
      select: {
        user: {
          select: { id: true, name: true, role: { select: { label: true } } },
        },
      },
    }),
    ctx.db.announcementRead.findMany({
      where: { announcementId: id },
      select: { userId: true, readAt: true },
    }),
  ])
  const readAt = new Map(reads.map((r) => [r.userId, r.readAt]))
  return sent
    .map(({ user }) => ({
      id: user.id,
      name: user.name,
      sub: user.role.label,
      readAt: readAt.has(user.id) ? at(readAt.get(user.id)!) : null,
    }))
    .sort(
      (x, y) =>
        Number(!!y.readAt) - Number(!!x.readAt) || x.name.localeCompare(y.name),
    )
}

/** Who the viewer may address: the desk anyone, a trainer their batches. */
export async function audienceOptions(ctx: Context): Promise<AudienceOptions> {
  if (await canDo(ctx, "announcements", "full")) {
    const [courses, batches] = await Promise.all([
      ctx.db.course.findMany({
        where: { status: "ACTIVE" },
        orderBy: { name: "asc" },
        select: { id: true, name: true },
      }),
      ctx.db.batch.findMany({
        orderBy: { code: "asc" },
        select: { id: true, code: true },
      }),
    ])
    return {
      roles: [...AUDIENCE_ROLES],
      courses,
      batches: batches.map((b) => ({ id: b.id, name: b.code })),
    }
  }
  const taught = await taughtBatchIds(ctx)
  const batches = await ctx.db.batch.findMany({
    where: { id: { in: taught } },
    orderBy: { code: "asc" },
    select: { id: true, code: true },
  })
  return {
    roles: [],
    courses: [],
    batches: batches.map((b) => ({ id: b.id, name: b.code })),
  }
}

/** Whether the viewer may post at all (desk, or a trainer with the switch). */
export async function mayPostAnnouncements(ctx: Context): Promise<boolean> {
  if (await canDo(ctx, "announcements", "full")) return true
  return (
    ctx.viewer?.role === "trainer" &&
    (await accessLevel(ctx, "announcements")) === "own" &&
    (await trainerSwitchOn(ctx, "announcements.post"))
  )
}

const audienceSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("Everyone") }),
  z.object({ kind: z.literal("Role"), value: z.enum(AUDIENCE_ROLES) }),
  z.object({ kind: z.literal("Course"), value: z.string().min(1) }),
  z.object({ kind: z.literal("Batch"), value: z.string().min(1) }),
])

const saveSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(3, "Enter a title.").max(200),
  body: z.string().trim().max(10_000),
  audience: audienceSchema,
  channels: z
    .array(z.enum(["Portal", "Email", "WhatsApp", "SMS"]))
    .max(4)
    .default(["Portal"]),
  pinned: z.boolean().default(false),
  /** Campus date, or date and time ("YYYY-MM-DDTHH:MM"). */
  sendAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/, "Pick a date and time.")
    .optional(),
  send: z.boolean(),
})

type Saved = { id: string; status: Announcement["status"] }

export async function saveAnnouncementFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<Saved>> {
  const result = await runAction<
    typeof saveSchema,
    Saved & { outbox: string[]; edited?: boolean }
  >(
    ctx,
    {
      input: saveSchema,
      module: "communication",
      // Trainers hold "own"; the handler checks the switch and the batch.
      permission: { module: "announcements", level: "view" },
      audit: (input, r) => ({
        action: input.id ? "update" : "create",
        module: "announcements",
        recordType: "announcement",
        recordId: r.id,
        summary: `${r.edited ? "Edited sent" : r.status === "Sent" ? "Sent" : r.status === "Scheduled" ? "Scheduled" : "Saved draft"} announcement “${input.title}”`,
      }),
    },
    async ({ tx }, input) => {
      const me = ctx.viewer!.membershipId
      const desk = await canDo(ctx, "announcements", "full")
      if (!desk) {
        if (!(await mayPostAnnouncements(ctx)))
          throw new AccessError("FORBIDDEN")
        if (
          input.audience.kind !== "Batch" ||
          !(await taughtBatchIds(ctx)).includes(input.audience.value)
        )
          throw new ActionError("You can post only to batches you teach.")
      }
      const a = input.audience
      if (a.kind === "Course") {
        const found = await tx.course.findFirst({ where: { id: a.value } })
        if (!found) throw new ActionError("This course no longer exists.")
      }
      if (a.kind === "Batch") {
        const found = await tx.batch.findFirst({ where: { id: a.value } })
        if (!found) throw new ActionError("This batch no longer exists.")
      }

      const now = new Date()
      const sendAt = input.sendAt
        ? campusInstant(
            input.sendAt.slice(0, 10),
            input.sendAt.slice(11) || "08:00",
          )
        : null
      const status = !input.send
        ? "DRAFT"
        : sendAt && sendAt > now
          ? "SCHEDULED"
          : "SENT"
      if (input.send && input.body.length < 10)
        throw new ActionError("Write a message of at least 10 characters.", {
          body: ["Write a message of at least 10 characters."],
        })
      const channels = [...new Set<Channel>(["Portal", ...input.channels])]
      const data = {
        title: input.title,
        body: input.body,
        audience: kindToDb[a.kind],
        audienceRef: a.kind === "Everyone" ? null : a.value,
        channels,
        pinned: input.pinned,
        status,
        sendAt:
          status === "SENT" ? now : status === "SCHEDULED" ? sendAt : null,
      } as const

      let id: string
      if (input.id) {
        const current = await tx.announcement.findFirst({
          where: { id: input.id },
          select: { id: true, authorId: true, status: true },
        })
        if (!current)
          throw new ActionError("This announcement no longer exists.")
        if (!desk && current.authorId !== me) throw new AccessError("FORBIDDEN")
        if (current.status === "SENT") {
          // Only the wording and the pin: who got it, and how, stays. Nobody
          // is told again; the notice in their portal shows the new words.
          if (input.body.length < 10)
            throw new ActionError("Write a message of at least 10 characters.")
          await tx.announcement.update({
            where: { id: current.id },
            data: {
              title: input.title,
              body: input.body,
              pinned: input.pinned,
            },
          })
          await tx.notification.updateMany({
            where: { link: { endsWith: marker(current.id) } },
            data: { title: input.title, detail: input.body.slice(0, 200) },
          })
          return { id: current.id, status: "Sent", outbox: [], edited: true }
        }
        await tx.announcement.update({ where: { id: current.id }, data })
        id = current.id
      } else {
        const row = await tx.announcement.create({
          data: { ...data, tenantId: ctx.tenantId, authorId: me },
        })
        id = row.id
      }
      const outbox =
        status === "SENT"
          ? await deliver(tx, {
              id,
              title: input.title,
              body: input.body,
              audience: a,
              channels,
            })
          : []
      return { id, status: statusFromDb[status], outbox }
    },
    raw,
  )
  if (!result.ok) return result
  await deliverAfterCommit(ctx.tenantId, result.data.outbox)
  return { ok: true, data: { id: result.data.id, status: result.data.status } }
}

/**
 * Deletes an announcement. One already sent also disappears from everyone's
 * portal; an email that went out cannot be called back.
 */
export function deleteAnnouncementFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return runAction(
    ctx,
    {
      input: z.object({ id: z.string().min(1) }),
      module: "communication",
      permission: { module: "announcements", level: "view" },
      audit: (input, r: { id: string; title: string }) => ({
        action: "delete",
        module: "announcements",
        recordType: "announcement",
        recordId: input.id,
        summary: `Deleted announcement “${r.title}”`,
      }),
    },
    async ({ tx }, input) => {
      const current = await tx.announcement.findFirst({
        where: { id: input.id },
        select: { id: true, title: true, authorId: true, status: true },
      })
      if (!current) throw new ActionError("This announcement no longer exists.")
      const desk = await canDo(ctx, "announcements", "full")
      if (!desk && current.authorId !== ctx.viewer!.membershipId)
        throw new AccessError("FORBIDDEN")
      await tx.notification.deleteMany({
        where: { link: { endsWith: marker(current.id) } },
      })
      await tx.announcement.delete({ where: { id: current.id } })
      return { id: current.id, title: current.title }
    },
    raw,
  )
}

/** Sends Scheduled announcements whose time has come, exactly once. */
export async function sendDueAnnouncements(tenantId: string, now: Date) {
  const db = forTenant(tenantId)
  const due = await db.announcement.findMany({
    where: { status: "SCHEDULED", sendAt: { lte: now } },
    select: {
      id: true,
      title: true,
      body: true,
      audience: true,
      audienceRef: true,
      channels: true,
    },
  })
  let sent = 0
  for (const a of due) {
    const outbox = await db.$transaction(async (tx) => {
      // Claim it: a second run finds it already Sent and skips it.
      const { count } = await tx.announcement.updateMany({
        where: { id: a.id, status: "SCHEDULED" },
        data: { status: "SENT" },
      })
      if (!count) return null
      const kind = kindFromDb[a.audience]
      return deliver(tx, {
        id: a.id,
        title: a.title,
        body: a.body,
        audience: (kind === "Everyone"
          ? { kind }
          : { kind, value: a.audienceRef ?? "" }) as Audience,
        channels: channelsOf(a.channels),
      })
    })
    if (outbox === null) continue
    sent++
    await deliverAfterCommit(tenantId, outbox)
  }
  return sent
}

/** Records that the viewer read an announcement sent to them. */
export function markAnnouncementReadFor(ctx: Context, raw: unknown) {
  return runSelfAction(
    ctx,
    { input: z.object({ id: z.string().min(1) }) },
    async ({ tx }, input) => {
      const me = ctx.viewer!.membershipId
      const got = await tx.notification.findFirst({
        where: { userId: me, link: { endsWith: marker(input.id) } },
        select: { id: true },
      })
      const covered =
        !got &&
        (await tx.announcement.count({
          where: {
            id: input.id,
            status: "SENT",
            OR: await audienceMatch(ctx),
          },
        }))
      if (!got && !covered)
        throw new ActionError("This announcement was not sent to you.")
      await tx.notification.updateMany({
        where: {
          userId: me,
          link: { endsWith: marker(input.id) },
          readAt: null,
        },
        data: { readAt: new Date() },
      })
      const read = await tx.announcementRead.findFirst({
        where: { announcementId: input.id, userId: me },
      })
      if (!read)
        try {
          await tx.announcementRead.create({
            data: {
              tenantId: ctx.tenantId,
              announcementId: input.id,
              userId: me,
            },
          })
        } catch (e) {
          if (
            e instanceof Prisma.PrismaClientKnownRequestError &&
            e.code === "P2002"
          )
            throw new ActionError("Already marked as read.")
          throw e
        }
      return { id: input.id }
    },
    raw,
  )
}
