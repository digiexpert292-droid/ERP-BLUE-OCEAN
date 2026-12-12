import "server-only"
import { z } from "zod"
import { Prisma } from "@/generated/prisma/client"
import {
  MESSAGE_MAX,
  TICKET_CATEGORIES,
  type Ticket,
  type TicketStatus,
} from "@/lib/comms-rules"
import { portalForRole, type RoleKey } from "@/lib/rbac"
import { campusClock } from "@/lib/time"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantTx } from "@/server/db/tenant-scope"
import { AccessError, canDo } from "@/server/guards/guards"
import { nextId } from "@/server/ids/next-id"
import { deliverAfterCommit, notifyUsers } from "./deliver"
import { runSelfAction } from "./self-action"

// Support tickets. Anyone signed in raises and follows their own; the desk
// (students full: admin, coordinator, front desk) sees all, replies, assigns
// and changes status. A desk reply moves Open to In progress and tells the
// raiser; any reply on a Resolved ticket reopens it.

const statusFromDb = {
  OPEN: "Open",
  IN_PROGRESS: "In progress",
  WAITING: "Waiting",
  RESOLVED: "Resolved",
} as const
const statusToDb = {
  Open: "OPEN",
  "In progress": "IN_PROGRESS",
  Waiting: "WAITING",
  Resolved: "RESOLVED",
} as const
const priorityFromDb = { LOW: "Low", NORMAL: "Normal", HIGH: "High" } as const
const priorityToDb = { Low: "LOW", Normal: "NORMAL", High: "HIGH" } as const

const at = (d: Date) => {
  const c = campusClock(d)
  return `${c.date} ${c.time}`
}

const roleOf = (key: string): Ticket["raisedByRole"] =>
  key === "student"
    ? "Student"
    : key === "trainer"
      ? "Trainer"
      : key === "parent"
        ? "Parent"
        : "Staff"

const isDesk = (ctx: Context) => canDo(ctx, "students", "full")

const include = {
  raisedBy: { select: { name: true, role: { select: { key: true } } } },
  assignee: { select: { id: true, name: true } },
  replies: {
    orderBy: { sentAt: "asc" as const },
    select: { body: true, sentAt: true, author: { select: { name: true } } },
  },
} satisfies Prisma.TicketInclude

type Row = Prisma.TicketGetPayload<{ include: typeof include }>

const toTicket = (t: Row): Ticket => ({
  id: t.number,
  subject: t.subject,
  category: (TICKET_CATEGORIES as readonly string[]).includes(t.category)
    ? (t.category as Ticket["category"])
    : "Other",
  priority: priorityFromDb[t.priority],
  status: statusFromDb[t.status],
  raisedBy: t.raisedBy.name,
  raisedByRole: roleOf(t.raisedBy.role.key),
  assignee: t.assignee?.name,
  assigneeId: t.assignee?.id,
  created: at(t.createdAt),
  updated: at(t.updatedAt),
  replies: t.replies.map((r) => ({
    from: r.author.name,
    body: r.body,
    at: at(r.sentAt),
  })),
})

/** The desk sees every ticket; anyone else only their own. */
export async function listTickets(ctx: Context): Promise<Ticket[]> {
  if (!ctx.viewer) return []
  const rows = await ctx.db.ticket.findMany({
    where: (await isDesk(ctx)) ? {} : { raisedById: ctx.viewer.membershipId },
    include,
    orderBy: { updatedAt: "desc" },
  })
  return rows.map(toTicket)
}

/** One ticket by its number, for the raiser or the desk (else null). */
export async function ticketDetail(
  ctx: Context,
  number: string,
): Promise<Ticket | null> {
  if (!ctx.viewer) return null
  const t = await ctx.db.ticket.findFirst({
    where: {
      number,
      ...((await isDesk(ctx)) ? {} : { raisedById: ctx.viewer.membershipId }),
    },
    include,
  })
  return t ? toTicket(t) : null
}

/** Open tickets for dashboards and approvals (0 for anyone off the desk). */
export async function deskTickets(
  ctx: Context,
): Promise<{ open: number; unassigned: number; high: number }> {
  if (!ctx.viewer || !(await isDesk(ctx)))
    return { open: 0, unassigned: 0, high: 0 }
  const open = { status: { not: "RESOLVED" as const } }
  const [all, unassigned, high] = await Promise.all([
    ctx.db.ticket.count({ where: open }),
    ctx.db.ticket.count({ where: { ...open, assigneeId: null } }),
    ctx.db.ticket.count({ where: { ...open, priority: "HIGH" } }),
  ])
  return { open: all, unassigned, high }
}

/** People who can be given a ticket (desk staff with a login). */
export async function ticketAssignees(
  ctx: Context,
): Promise<{ id: string; name: string }[]> {
  if (!(await isDesk(ctx))) return []
  return ctx.db.user.findMany({
    where: {
      status: "ACTIVE",
      role: {
        key: { in: ["super_admin", "admin", "coordinator", "front_desk"] },
      },
    },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  })
}

const raiseSchema = z.object({
  subject: z.string().trim().min(4, "Give it a short subject.").max(200),
  category: z.enum(TICKET_CATEGORIES),
  priority: z.enum(["Low", "Normal", "High"]).default("Normal"),
  body: z.string().trim().min(10, "Tell us a bit more.").max(MESSAGE_MAX),
})

export function raiseTicketFor(ctx: Context, raw: unknown) {
  return runSelfAction<typeof raiseSchema, { id: string; number: string }>(
    ctx,
    {
      input: raiseSchema,
      module: "communication",
      audit: (input, r) => ({
        action: "create",
        module: "students",
        recordType: "ticket",
        recordId: r.number,
        summary: `Raised ticket ${r.number}: ${input.subject}`,
      }),
    },
    async ({ tx }, input) => {
      const me = ctx.viewer!.membershipId
      const number = await nextId(tx, ctx.tenantId, "ticket", { prefix: "" })
      const t = await tx.ticket.create({
        data: {
          tenantId: ctx.tenantId,
          number,
          subject: input.subject,
          category: input.category,
          priority: priorityToDb[input.priority],
          raisedById: me,
          replies: {
            create: { tenantId: ctx.tenantId, authorId: me, body: input.body },
          },
        },
      })
      return { id: t.id, number }
    },
    raw,
  )
}

async function ticketFor(tx: TenantTx, number: string) {
  const t = await tx.ticket.findFirst({
    where: { number },
    select: {
      id: true,
      number: true,
      subject: true,
      status: true,
      raisedById: true,
    },
  })
  if (!t) throw new ActionError("This ticket no longer exists.")
  return t
}

const replySchema = z.object({
  number: z.string().min(1),
  body: z.string().trim().min(1, "Write a reply.").max(MESSAGE_MAX),
})

export async function replyTicketFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ number: string; status: TicketStatus }>> {
  const result = await runSelfAction<
    typeof replySchema,
    { number: string; status: TicketStatus; outbox: string[] }
  >(
    ctx,
    { input: replySchema, module: "communication" },
    async ({ tx }, input) => {
      const me = ctx.viewer!.membershipId
      const t = await ticketFor(tx, input.number)
      const desk = await isDesk(ctx)
      const raiser = t.raisedById === me
      if (!desk && !raiser) throw new AccessError("FORBIDDEN")
      await tx.ticketReply.create({
        data: {
          tenantId: ctx.tenantId,
          ticketId: t.id,
          authorId: me,
          body: input.body,
        },
      })
      // The raiser's own reply counts as the raiser even for desk staff.
      const fromDesk = desk && !raiser
      const status =
        t.status === "RESOLVED"
          ? fromDesk
            ? "IN_PROGRESS"
            : "OPEN"
          : fromDesk && t.status === "OPEN"
            ? "IN_PROGRESS"
            : !fromDesk && t.status === "WAITING"
              ? "IN_PROGRESS"
              : t.status
      await tx.ticket.update({
        where: { id: t.id },
        data: { status, updatedAt: new Date() },
      })
      let outbox: string[] = []
      if (fromDesk) {
        const user = await tx.user.findFirst({
          where: { id: t.raisedById },
          select: { role: { select: { key: true } } },
        })
        const portal = user
          ? portalForRole(user.role.key as RoleKey)
          : undefined
        outbox = await notifyUsers(tx, {
          userIds: [t.raisedById],
          type: "Ticket",
          title: `Reply on ${t.number}`,
          detail: t.subject,
          link:
            portal === "student"
              ? "/student/help"
              : portal === "admin"
                ? `/admin/tickets/${t.number}`
                : undefined,
          channels: ["Portal", "Email"],
          email: {
            subject: `${t.number}: ${t.subject}`,
            body: input.body,
          },
          source: "ticket",
          sourceId: t.id,
        })
      }
      return { number: t.number, status: statusFromDb[status], outbox }
    },
    raw,
  )
  if (!result.ok) return result
  await deliverAfterCommit(ctx.tenantId, result.data.outbox)
  return {
    ok: true,
    data: { number: result.data.number, status: result.data.status },
  }
}

export function updateTicketFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: z.object({
        number: z.string().min(1),
        status: z
          .enum(["Open", "In progress", "Waiting", "Resolved"])
          .optional(),
        assigneeId: z.string().nullable().optional(),
        priority: z.enum(["Low", "Normal", "High"]).optional(),
      }),
      module: "communication",
      permission: { module: "students", level: "full" },
      audit: (input) => ({
        action: "update",
        module: "students",
        recordType: "ticket",
        recordId: input.number,
        summary: `Ticket ${input.number}: ${[
          input.status && `status ${input.status}`,
          input.priority && `priority ${input.priority}`,
          input.assigneeId !== undefined &&
            (input.assigneeId ? "assigned" : "unassigned"),
        ]
          .filter(Boolean)
          .join(", ")}`,
      }),
    },
    async ({ tx }, input) => {
      const t = await ticketFor(tx, input.number)
      if (input.assigneeId) {
        const staff = await tx.user.findFirst({
          where: {
            id: input.assigneeId,
            role: { key: { notIn: ["student", "parent", "trainer"] } },
          },
          select: { id: true },
        })
        if (!staff) throw new ActionError("Pick a member of staff.")
      }
      await tx.ticket.update({
        where: { id: t.id },
        data: {
          ...(input.status ? { status: statusToDb[input.status] } : {}),
          ...(input.priority ? { priority: priorityToDb[input.priority] } : {}),
          ...(input.assigneeId !== undefined
            ? { assigneeId: input.assigneeId }
            : {}),
        },
      })
      return { number: t.number }
    },
    raw,
  )
}
