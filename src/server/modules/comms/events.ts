import "server-only"
import { adminDelete } from "@/server/actions/admin-delete"
import { z } from "zod"
import { Prisma } from "@/generated/prisma/client"
import {
  EVENT_KINDS,
  type EventAudienceKind,
  type EventCard,
  type EventKind,
  type Rsvp,
} from "@/lib/comms-rules"
import { portalForRole, type RoleKey } from "@/lib/rbac"
import { campusClock, campusInstant, campusToday, formatDate } from "@/lib/time"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantTx } from "@/server/db/tenant-scope"
import { AccessError, canDo } from "@/server/guards/guards"
import { deliverAfterCommit, notifyUsers } from "./deliver"

// Campus events with RSVP and attendance. The desk (events full) runs them;
// everyone else sees and answers only events whose audience includes them.

const audienceFromDb = {
  EVERYONE: "Everyone",
  STAFF: "Staff",
  COURSE: "Course",
  BATCH: "Batch",
} as const
const audienceToDb = {
  Everyone: "EVERYONE",
  Staff: "STAFF",
  Course: "COURSE",
  Batch: "BATCH",
} as const
const answerFromDb = {
  GOING: "Going",
  MAYBE: "Maybe",
  NOT_GOING: "Not going",
} as const
const answerToDb = {
  Going: "GOING",
  Maybe: "MAYBE",
  "Not going": "NOT_GOING",
} as const

const NOT_STAFF: RoleKey[] = ["student", "parent"]
const seated = { status: { not: "CANCELLED" as const } }

/** Where the viewer sits: staff or not, and the batches/courses they belong to. */
async function viewerReach(ctx: Context) {
  const role = ctx.viewer?.role
  let batchIds: string[] = []
  if (role === "trainer") {
    const rows = await ctx.db.batchTrainer.findMany({
      where: { trainer: { userId: ctx.viewer!.membershipId } },
      select: { batchId: true },
    })
    batchIds = rows.map((r) => r.batchId)
  } else if (role === "student" || role === "parent") {
    const rows = await ctx.db.enrolment.findMany({
      where: {
        ...seated,
        student:
          role === "student"
            ? { userId: ctx.viewer!.membershipId }
            : {
                guardians: {
                  some: {
                    portalAccess: true,
                    guardian: { userId: ctx.viewer!.membershipId },
                  },
                },
              },
      },
      select: { batchId: true },
    })
    batchIds = rows.map((r) => r.batchId)
  }
  const batches = await ctx.db.batch.findMany({
    where: { id: { in: batchIds } },
    select: { courseId: true },
  })
  return {
    staff: !!role && !NOT_STAFF.includes(role),
    batchIds: new Set(batchIds),
    courseIds: new Set(batches.map((b) => b.courseId)),
  }
}

type Reach = Awaited<ReturnType<typeof viewerReach>>

const inAudience = (
  reach: Reach,
  e: { audience: keyof typeof audienceFromDb; audienceRef: string | null },
) =>
  e.audience === "EVERYONE" ||
  (e.audience === "STAFF" && reach.staff) ||
  (e.audience === "COURSE" && reach.courseIds.has(e.audienceRef ?? "")) ||
  (e.audience === "BATCH" && reach.batchIds.has(e.audienceRef ?? ""))

type Row = Prisma.EventGetPayload<{
  include: { rsvps: { select: { userId: true; answer: true } } }
}>

async function toCards(
  ctx: Context,
  rows: Row[],
  me?: string,
): Promise<EventCard[]> {
  const refs = rows.map((r) => r.audienceRef).filter((r): r is string => !!r)
  const [courses, batches] = await Promise.all([
    ctx.db.course.findMany({
      where: { id: { in: refs } },
      select: { id: true, name: true },
    }),
    ctx.db.batch.findMany({
      where: { id: { in: refs } },
      select: { id: true, code: true },
    }),
  ])
  const names = new Map([
    ...courses.map((c) => [c.id, c.name] as const),
    ...batches.map((b) => [b.id, b.code] as const),
  ])
  return rows.map((e) => {
    const start = campusClock(e.startsAt)
    const kind = audienceFromDb[e.audience]
    const mine = me ? e.rsvps.find((r) => r.userId === me) : undefined
    return {
      id: e.id,
      title: e.title,
      date: start.date,
      start: start.time,
      end: campusClock(e.endsAt).time,
      location: e.location ?? "",
      audience:
        kind === "Everyone"
          ? "Everyone"
          : kind === "Staff"
            ? "Staff only"
            : (names.get(e.audienceRef ?? "") ?? "Removed"),
      audienceKind: kind,
      audienceRef: e.audienceRef,
      description: e.description ?? "",
      rsvp: e.needsRsvp,
      capacity: e.capacity ?? undefined,
      kind: (EVENT_KINDS.includes(e.kind as EventKind)
        ? e.kind
        : "Workshop") as EventKind,
      going: e.rsvps.filter((r) => r.answer === "GOING").length,
      myAnswer: mine ? answerFromDb[mine.answer] : undefined,
      ...(e.cancelledAt ? { cancelled: e.cancelReason ?? "" } : {}),
    }
  })
}

const include = { rsvps: { select: { userId: true, answer: true } } } as const

/** Events the viewer may see: all for the desk, else their audience's. */
export async function listEvents(ctx: Context): Promise<EventCard[]> {
  if (!ctx.viewer || !(await canDo(ctx, "events", "view"))) return []
  const rows = await ctx.db.event.findMany({
    include,
    orderBy: { startsAt: "asc" },
  })
  if (await canDo(ctx, "events", "full")) return toCards(ctx, rows)
  const reach = await viewerReach(ctx)
  return toCards(
    ctx,
    rows.filter((e) => inAudience(reach, e)),
    ctx.viewer.membershipId,
  )
}

export type EventDetail = {
  event: EventCard
  rsvps: Rsvp[]
  counts: { going: number; maybe: number; notGoing: number; attended: number }
}

/** One event with everyone's answers (the desk only). */
export async function eventDetail(
  ctx: Context,
  id: string,
): Promise<EventDetail | null> {
  if (!(await canDo(ctx, "events", "full"))) return null
  const e = await ctx.db.event.findFirst({ where: { id }, include })
  if (!e) return null
  const [card] = await toCards(ctx, [e])
  const rows = await ctx.db.eventRsvp.findMany({
    where: { eventId: id },
    orderBy: { answered: "asc" },
    select: {
      answer: true,
      attended: true,
      user: {
        select: { id: true, name: true, role: { select: { label: true } } },
      },
    },
  })
  const rsvps: Rsvp[] = rows.map((r) => ({
    personId: r.user.id,
    name: r.user.name,
    sub: r.user.role.label,
    answer: answerFromDb[r.answer],
    attended: r.attended,
  }))
  const count = (a: Rsvp["answer"]) =>
    rsvps.filter((r) => r.answer === a).length
  return {
    event: card!,
    rsvps,
    counts: {
      going: count("Going"),
      maybe: count("Maybe"),
      notGoing: count("Not going"),
      attended: rsvps.filter((r) => r.attended).length,
    },
  }
}

/** Login ids an event's audience reaches (for the invitation). */
async function audienceUsers(
  tx: TenantTx,
  kind: EventAudienceKind,
  ref: string | null,
): Promise<string[]> {
  const active = { status: "ACTIVE" as const }
  if (kind === "Everyone" || kind === "Staff") {
    const rows = await tx.user.findMany({
      where:
        kind === "Staff"
          ? { ...active, role: { key: { notIn: NOT_STAFF } } }
          : active,
      select: { id: true },
    })
    return rows.map((r) => r.id)
  }
  const batches = await tx.batch.findMany({
    where: kind === "Course" ? { courseId: ref! } : { id: ref! },
    select: {
      trainers: { select: { trainer: { select: { userId: true } } } },
      enrolments: {
        where: seated,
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
      },
    },
  })
  const ids = batches.flatMap((b) => [
    ...b.trainers.map((t) => t.trainer.userId),
    ...b.enrolments.flatMap((e) => [
      e.student.userId,
      ...e.student.guardians.map((g) => g.guardian.userId),
    ]),
  ])
  return [...new Set(ids.filter((id): id is string => !!id))]
}

/** Tells these people about an event, each with the link of their own portal. */
async function tellAbout(
  ctx: Context,
  tx: TenantTx,
  e: { id: string },
  userIds: string[],
  title: string,
  detail: string,
): Promise<string[]> {
  const users = await tx.user.findMany({
    where: {
      id: { in: userIds.filter((id) => id !== ctx.viewer?.membershipId) },
      status: "ACTIVE",
    },
    select: { id: true, role: { select: { key: true } } },
  })
  const byLink = new Map<string, string[]>()
  for (const u of users) {
    const portal = portalForRole(u.role.key as RoleKey)
    const link =
      portal === "admin" ? `/admin/events/${e.id}` : `/${portal}/events`
    byLink.set(link, [...(byLink.get(link) ?? []), u.id])
  }
  const outbox: string[] = []
  for (const [link, ids] of byLink)
    outbox.push(
      ...(await notifyUsers(tx, {
        userIds: ids,
        type: "Event",
        title,
        detail,
        link,
        channels: ["Portal", "Email"],
        source: "event",
        sourceId: e.id,
      })),
    )
  return outbox
}

/** The audience plus anyone who answered before it was narrowed. */
async function invited(
  tx: TenantTx,
  e: {
    id: string
    audience: keyof typeof audienceFromDb
    audienceRef: string | null
  },
) {
  const answered = await tx.eventRsvp.findMany({
    where: { eventId: e.id, answer: { not: "NOT_GOING" } },
    select: { userId: true },
  })
  return [
    ...new Set([
      ...(await audienceUsers(tx, audienceFromDb[e.audience], e.audienceRef)),
      ...answered.map((r) => r.userId),
    ]),
  ]
}

const time = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter a time like 09:30")

const eventSchema = z
  .object({
    id: z.string().optional(),
    title: z.string().trim().min(3, "Enter a title.").max(160),
    kind: z.enum(EVENT_KINDS as [EventKind, ...EventKind[]]),
    date: z.iso.date("Pick the date."),
    start: time,
    end: time,
    location: z.string().trim().min(1, "Enter where it is.").max(160),
    audience: z.enum(["Everyone", "Staff", "Course", "Batch"]),
    audienceRef: z.string().optional(),
    description: z.string().trim().max(5000).default(""),
    rsvp: z.boolean(),
    capacity: z.number().int().min(1).max(100_000).nullable().optional(),
  })
  .refine((v) => v.start < v.end, {
    message: "The end must be after the start.",
    path: ["end"],
  })
  .refine(
    (v) =>
      (v.audience !== "Course" && v.audience !== "Batch") || !!v.audienceRef,
    { message: "Pick who it is for.", path: ["audienceRef"] },
  )

export async function saveEventFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string; created: boolean }>> {
  const result = await runAction<
    typeof eventSchema,
    { id: string; created: boolean; outbox: string[] }
  >(
    ctx,
    {
      input: eventSchema,
      module: "events",
      permission: { module: "events", level: "full" },
      audit: (input, r) => ({
        action: r.created ? "create" : "update",
        module: "events",
        recordType: "event",
        recordId: r.id,
        summary: `${r.created ? "Created" : "Edited"} event “${input.title}” on ${input.date}`,
      }),
    },
    async ({ tx }, input) => {
      const ref =
        input.audience === "Course" || input.audience === "Batch"
          ? input.audienceRef!
          : null
      if (input.audience === "Course" && ref) {
        if (!(await tx.course.findFirst({ where: { id: ref } })))
          throw new ActionError("This course no longer exists.")
      }
      if (input.audience === "Batch" && ref) {
        if (!(await tx.batch.findFirst({ where: { id: ref } })))
          throw new ActionError("This batch no longer exists.")
      }
      const data = {
        title: input.title,
        kind: input.kind,
        description: input.description || null,
        startsAt: campusInstant(input.date, input.start),
        endsAt: campusInstant(input.date, input.end),
        location: input.location,
        audience: audienceToDb[input.audience],
        audienceRef: ref,
        needsRsvp: input.rsvp,
        capacity: input.rsvp ? (input.capacity ?? null) : null,
      }
      const when = `${formatDate(input.date)} ${input.start}–${input.end} · ${input.location}`
      if (input.id) {
        const found = await tx.event.findFirst({ where: { id: input.id } })
        if (!found) throw new ActionError("This event no longer exists.")
        if (found.cancelledAt)
          throw new ActionError("This event was cancelled.")
        const moved =
          found.startsAt.getTime() !== data.startsAt.getTime() ||
          found.endsAt.getTime() !== data.endsAt.getTime() ||
          found.location !== data.location
        if (
          input.date < campusToday() &&
          found.startsAt.getTime() !== data.startsAt.getTime()
        )
          throw new ActionError("The date has passed.", {
            date: ["The date has passed."],
          })
        const before = await invited(tx, found)
        await tx.event.update({ where: { id: found.id }, data })
        if (data.endsAt <= new Date())
          return { id: found.id, created: false, outbox: [] }
        // Those already invited hear of a new time or place; people the event
        // was opened to get the invitation.
        const now = await audienceUsers(tx, input.audience, ref)
        const old = new Set(before)
        const outbox = [
          ...(moved
            ? await tellAbout(
                ctx,
                tx,
                found,
                before,
                `Event changed: ${input.title}`,
                `Now ${when}`,
              )
            : []),
          ...(await tellAbout(
            ctx,
            tx,
            found,
            now.filter((id) => !old.has(id)),
            `New event: ${input.title}`,
            when,
          )),
        ]
        return { id: found.id, created: false, outbox }
      }
      if (input.date < campusToday())
        throw new ActionError("The date has passed.", {
          date: ["The date has passed."],
        })
      const e = await tx.event.create({
        data: { ...data, tenantId: ctx.tenantId },
      })
      const outbox = await tellAbout(
        ctx,
        tx,
        e,
        await audienceUsers(tx, input.audience, ref),
        `New event: ${input.title}`,
        when,
      )
      return { id: e.id, created: true, outbox }
    },
    raw,
  )
  if (!result.ok) return result
  await deliverAfterCommit(ctx.tenantId, result.data.outbox)
  return {
    ok: true,
    data: { id: result.data.id, created: result.data.created },
  }
}

const cancelSchema = z.object({
  id: z.string().min(1),
  reason: z
    .string()
    .trim()
    .min(3, "Say why, so people know what happened.")
    .max(255),
})

/** Calls an event off before it ends; everyone invited is told why. */
export async function cancelEventFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  const result = await runAction<
    typeof cancelSchema,
    { id: string; title: string; outbox: string[] }
  >(
    ctx,
    {
      input: cancelSchema,
      module: "events",
      permission: { module: "events", level: "full" },
      audit: (input, r) => ({
        action: "update",
        module: "events",
        recordType: "event",
        recordId: input.id,
        summary: `Cancelled event “${r.title}”: ${input.reason}`,
      }),
    },
    async ({ tx }, input) => {
      const e = await tx.event.findFirst({ where: { id: input.id } })
      if (!e) throw new ActionError("This event no longer exists.")
      if (e.cancelledAt)
        throw new ActionError("This event is already cancelled.")
      if (e.endsAt <= new Date())
        throw new ActionError("This event is already over.")
      await tx.event.update({
        where: { id: e.id },
        data: { cancelledAt: new Date(), cancelReason: input.reason },
      })
      const was = campusClock(e.startsAt)
      const outbox = await tellAbout(
        ctx,
        tx,
        e,
        await invited(tx, e),
        `Event cancelled: ${e.title}`,
        `It was on ${formatDate(was.date)} ${was.time}. ${input.reason}`,
      )
      return { id: e.id, title: e.title, outbox }
    },
    raw,
  )
  if (!result.ok) return result
  await deliverAfterCommit(ctx.tenantId, result.data.outbox)
  return { ok: true, data: { id: result.data.id } }
}

/** The viewer's own RSVP: only for their events, before the start. */
export function rsvpFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: z.object({
        eventId: z.string().min(1),
        answer: z.enum(["Going", "Maybe", "Not going"]),
      }),
      module: "events",
      permission: { module: "events", level: "view" },
    },
    async ({ tx }, input) => {
      const me = ctx.viewer!.membershipId
      const e = await tx.event.findFirst({
        where: { id: input.eventId },
        select: {
          id: true,
          title: true,
          startsAt: true,
          needsRsvp: true,
          capacity: true,
          cancelledAt: true,
          audience: true,
          audienceRef: true,
        },
      })
      if (!e) throw new ActionError("This event no longer exists.")
      if (!(await canDo(ctx, "events", "full"))) {
        if (!inAudience(await viewerReach(ctx), e))
          throw new AccessError("FORBIDDEN")
      }
      if (e.cancelledAt) throw new ActionError("This event was cancelled.")
      if (!e.needsRsvp) throw new ActionError("This event has no RSVP.")
      if (e.startsAt <= new Date())
        throw new ActionError("This event has already started.")
      if (input.answer === "Going" && e.capacity) {
        const going = await tx.eventRsvp.count({
          where: { eventId: e.id, answer: "GOING", userId: { not: me } },
        })
        if (going >= e.capacity)
          throw new ActionError("Sorry, this event is full.")
      }
      const answer = answerToDb[input.answer]
      const current = await tx.eventRsvp.findFirst({
        where: { eventId: e.id, userId: me },
        select: { eventId: true },
      })
      if (current) {
        await tx.eventRsvp.update({
          where: { eventId_userId: { eventId: e.id, userId: me } },
          data: { answer, answered: new Date() },
        })
      } else {
        try {
          await tx.eventRsvp.create({
            data: { tenantId: ctx.tenantId, eventId: e.id, userId: me, answer },
          })
        } catch (err) {
          if (
            err instanceof Prisma.PrismaClientKnownRequestError &&
            err.code === "P2002"
          )
            throw new ActionError("Please try again.")
          throw err
        }
      }
      return { title: e.title, answer: input.answer }
    },
    raw,
  )
}

/** Ticks who attended, on or after the event day (the desk only). */
export function markEventAttendanceFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: z.object({
        eventId: z.string().min(1),
        userIds: z.array(z.string().min(1)).max(5000),
        attended: z.boolean(),
      }),
      module: "events",
      permission: { module: "events", level: "full" },
      audit: (input, r: { title: string; count: number }) => ({
        action: "update",
        module: "events",
        recordType: "event",
        recordId: input.eventId,
        summary: `Marked ${r.count} ${input.attended ? "attended" : "not attended"} at “${r.title}”`,
      }),
    },
    async ({ tx }, input) => {
      const e = await tx.event.findFirst({
        where: { id: input.eventId },
        select: { id: true, title: true, startsAt: true, cancelledAt: true },
      })
      if (!e) throw new ActionError("This event no longer exists.")
      if (e.cancelledAt) throw new ActionError("This event was cancelled.")
      if (campusToday() < campusClock(e.startsAt).date)
        throw new ActionError("Attendance opens on the day of the event.")
      const { count } = await tx.eventRsvp.updateMany({
        where: { eventId: e.id, userId: { in: input.userIds } },
        data: { attended: input.attended },
      })
      return { title: e.title, count }
    },
    raw,
  )
}

/** Deletes an event nobody has answered yet, or one that was cancelled. */
export const deleteEventFor = adminDelete(
  {
    module: "events",
    permission: "events",
    recordType: "event",
    what: "Event",
  },
  async ({ tx }, id) => {
    const found = await tx.event.findFirst({
      where: { id },
      select: {
        title: true,
        cancelledAt: true,
        _count: { select: { rsvps: true } },
      },
    })
    if (!found) throw new ActionError("This event no longer exists.")
    if (found._count.rsvps && !found.cancelledAt)
      throw new ActionError(
        "People have already answered this event. Cancel it first, so they are told.",
      )
    await tx.event.delete({ where: { id } })
    return found.title
  },
)
