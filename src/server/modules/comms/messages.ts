import "server-only"
import { z } from "zod"
import { MESSAGE_MAX, type Contact, type Thread } from "@/lib/comms-rules"
import { portalForRole, type RoleKey } from "@/lib/rbac"
import { campusClock } from "@/lib/time"
import { ActionError, type ActionResult } from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantTx } from "@/server/db/tenant-scope"
import { AccessError } from "@/server/guards/guards"
import { trainerSwitchOn } from "@/server/modules/lms/scope"
import { deliverAfterCommit, notifyUsers } from "./deliver"
import { runSelfAction } from "./self-action"

// One-to-one messages. Who may message whom:
// - staff: everyone with a login;
// - a trainer: staff, plus (with "messages.send") their students and those
//   students' portal parents;
// - students and parents: staff and their own trainers.

const NOT_STAFF: RoleKey[] = ["student", "parent", "trainer"]
const seated = { status: { not: "CANCELLED" as const } }
/** Someone idle this long also gets the message by email. */
const IDLE_MS = 15 * 60_000

const at = (d: Date) => {
  const c = campusClock(d)
  return `${c.date} ${c.time}`
}

const withLogin = { status: "ACTIVE" as const, authUserId: { not: null } }

async function staffContacts(ctx: Context) {
  return ctx.db.user.findMany({
    where: { ...withLogin, role: { key: { notIn: NOT_STAFF } } },
    select: { id: true, name: true, role: { select: { label: true } } },
  })
}

/** People the viewer may message, by name. */
export async function contacts(ctx: Context): Promise<Contact[]> {
  const viewer = ctx.viewer
  if (!viewer) return []
  const me = viewer.membershipId
  type Row = { id: string; name: string; role: { label: string } }
  let rows: Row[] = []

  if (!NOT_STAFF.includes(viewer.role)) {
    rows = await ctx.db.user.findMany({
      where: withLogin,
      select: { id: true, name: true, role: { select: { label: true } } },
    })
  } else if (viewer.role === "trainer") {
    rows = await staffContacts(ctx)
    if (await trainerSwitchOn(ctx, "messages.send")) {
      const places = await ctx.db.enrolment.findMany({
        where: {
          ...seated,
          batch: { trainers: { some: { trainer: { userId: me } } } },
        },
        select: { studentId: true },
      })
      const studentIds = places.map((p) => p.studentId)
      rows.push(
        ...(await ctx.db.user.findMany({
          where: {
            ...withLogin,
            OR: [
              { student: { id: { in: studentIds } } },
              {
                guardian: {
                  students: {
                    some: { studentId: { in: studentIds }, portalAccess: true },
                  },
                },
              },
            ],
          },
          select: { id: true, name: true, role: { select: { label: true } } },
        })),
      )
    }
  } else {
    // Students and parents: staff and the trainers of their batches.
    const student =
      viewer.role === "student"
        ? { userId: me }
        : {
            guardians: {
              some: { portalAccess: true, guardian: { userId: me } },
            },
          }
    rows = [
      ...(await staffContacts(ctx)),
      ...(await ctx.db.user.findMany({
        where: {
          ...withLogin,
          trainer: {
            batches: {
              some: { batch: { enrolments: { some: { ...seated, student } } } },
            },
          },
        },
        select: { id: true, name: true, role: { select: { label: true } } },
      })),
    ]
  }
  const byId = new Map(rows.filter((r) => r.id !== me).map((r) => [r.id, r]))
  return [...byId.values()]
    .map((r) => ({ id: r.id, name: r.name, role: r.role.label }))
    .sort((a, b) => a.name.localeCompare(b.name))
}

/** The viewer's conversations, newest first, with unread counts. */
export async function myThreads(ctx: Context): Promise<Thread[]> {
  if (!ctx.viewer) return []
  const me = ctx.viewer.membershipId
  const mine = await ctx.db.threadParticipant.findMany({
    where: { userId: me },
    select: {
      lastReadAt: true,
      thread: {
        select: {
          id: true,
          subject: true,
          participants: {
            select: {
              user: {
                select: {
                  id: true,
                  name: true,
                  role: { select: { label: true } },
                },
              },
            },
          },
          messages: {
            orderBy: { sentAt: "asc" },
            select: {
              senderId: true,
              body: true,
              sentAt: true,
              sender: { select: { name: true } },
            },
          },
        },
      },
    },
  })
  return mine
    .map(({ lastReadAt, thread: t }) => {
      const other = t.participants.find((p) => p.user.id !== me)?.user
      return {
        id: t.id,
        with: other?.name ?? "Former member",
        withRole: other?.role.label ?? "",
        subject: t.subject,
        messages: t.messages.map((m) => ({
          from: m.senderId === me ? "me" : m.sender.name,
          body: m.body,
          at: at(m.sentAt),
        })),
        unread: t.messages.filter(
          (m) => m.senderId !== me && (!lastReadAt || m.sentAt > lastReadAt),
        ).length,
        last: t.messages.at(-1)?.sentAt.getTime() ?? 0,
      }
    })
    .sort((a, b) => b.last - a.last)
    .map((t): Thread => ({
      id: t.id,
      with: t.with,
      withRole: t.withRole,
      subject: t.subject,
      messages: t.messages,
      unread: t.unread,
    }))
}

const homeFor = (role: RoleKey) => {
  const portal = portalForRole(role)
  if (portal === "admin") return "/admin/messages"
  if (portal === "parent") return "/parent/messages"
  if (portal === "student") return "/student/help?tab=messages"
  if (portal === "trainer") return "/trainer/messages"
  return undefined
}

/** Portal notice to the other person, plus email if they have been idle. */
async function tellRecipient(
  tx: TenantTx,
  threadId: string,
  toUserId: string,
  from: string,
  subject: string,
  body: string,
): Promise<string[]> {
  const [user, seen] = await Promise.all([
    tx.user.findFirst({
      where: { id: toUserId },
      select: { lastLoginAt: true, role: { select: { key: true } } },
    }),
    tx.threadParticipant.findFirst({
      where: { userId: toUserId, lastReadAt: { not: null } },
      orderBy: { lastReadAt: "desc" },
      select: { lastReadAt: true },
    }),
  ])
  if (!user) return []
  const active = Math.max(
    user.lastLoginAt?.getTime() ?? 0,
    seen?.lastReadAt?.getTime() ?? 0,
  )
  const idle = Date.now() - active > IDLE_MS
  return notifyUsers(tx, {
    userIds: [toUserId],
    type: "Message",
    title: `Message from ${from}`,
    detail: subject,
    link: homeFor(user.role.key as RoleKey),
    channels: idle ? ["Portal", "Email"] : ["Portal"],
    email: { subject: `${from}: ${subject}`, body },
    source: "message",
    sourceId: threadId,
  })
}

const sendSchema = z
  .object({
    threadId: z.string().optional(),
    toUserId: z.string().optional(),
    subject: z.string().trim().max(200).optional(),
    body: z.string().trim().min(1, "Write a message.").max(MESSAGE_MAX),
  })
  .refine((v) => !!v.threadId || !!v.toUserId, {
    message: "Choose who to message.",
    path: ["toUserId"],
  })

export async function sendMessageFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ threadId: string }>> {
  const result = await runSelfAction<
    typeof sendSchema,
    { threadId: string; outbox: string[] }
  >(
    ctx,
    { input: sendSchema, module: "communication" },
    async ({ tx }, input) => {
      const me = ctx.viewer!.membershipId
      const now = new Date()
      let threadId: string
      let toUserId: string
      let subject: string
      if (input.threadId) {
        const thread = await tx.messageThread.findFirst({
          where: { id: input.threadId, participants: { some: { userId: me } } },
          select: {
            id: true,
            subject: true,
            participants: { select: { userId: true } },
          },
        })
        if (!thread) throw new AccessError("FORBIDDEN")
        threadId = thread.id
        subject = thread.subject
        toUserId =
          thread.participants.find((p) => p.userId !== me)?.userId ?? me
      } else {
        const allowed = await contacts(ctx)
        if (!allowed.some((c) => c.id === input.toUserId))
          throw new ActionError("You cannot message this person.")
        if (!input.subject || input.subject.length < 2)
          throw new ActionError("Add a subject.", {
            subject: ["Add a subject."],
          })
        toUserId = input.toUserId!
        subject = input.subject
        const thread = await tx.messageThread.create({
          data: {
            tenantId: ctx.tenantId,
            subject,
            participants: {
              create: [
                { tenantId: ctx.tenantId, userId: me, lastReadAt: now },
                { tenantId: ctx.tenantId, userId: toUserId },
              ],
            },
          },
        })
        threadId = thread.id
      }
      await tx.message.create({
        data: {
          tenantId: ctx.tenantId,
          threadId,
          senderId: me,
          body: input.body,
          sentAt: now,
        },
      })
      await tx.threadParticipant.updateMany({
        where: { threadId, userId: me },
        data: { lastReadAt: now },
      })
      const outbox =
        toUserId === me
          ? []
          : await tellRecipient(
              tx,
              threadId,
              toUserId,
              ctx.viewer!.name,
              subject,
              input.body,
            )
      return { threadId, outbox }
    },
    raw,
  )
  if (!result.ok) return result
  await deliverAfterCommit(ctx.tenantId, result.data.outbox)
  return { ok: true, data: { threadId: result.data.threadId } }
}

/** Marks a conversation read for the viewer. */
export function readThreadFor(ctx: Context, raw: unknown) {
  return runSelfAction(
    ctx,
    { input: z.object({ threadId: z.string().min(1) }) },
    async ({ tx }, input) => {
      const { count } = await tx.threadParticipant.updateMany({
        where: { threadId: input.threadId, userId: ctx.viewer!.membershipId },
        data: { lastReadAt: new Date() },
      })
      if (!count) throw new AccessError("FORBIDDEN")
      return { threadId: input.threadId }
    },
    raw,
  )
}
