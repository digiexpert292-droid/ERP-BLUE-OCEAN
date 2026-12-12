import "server-only"
import type { Channel, NotificationType } from "@/lib/comms-rules"
import { forTenant, type TenantTx } from "@/server/db/tenant-scope"
import { sendEmail } from "@/server/integrations/email"
import { enqueue } from "@/server/jobs/client"

// Delivery: rows are written inside the caller's transaction (so a rollback
// leaves nothing behind) and sent only after commit with `flushOutbox`.

export type OutboxRow = {
  channel: "EMAIL" | "SMS" | "WHATSAPP"
  to: string
  subject?: string
  body: string
  source: string
  sourceId?: string
}

/** Writes outbox rows; SMS and WhatsApp are recorded only (NOT_SENT). */
export async function queueMessages(
  tx: TenantTx,
  rows: OutboxRow[],
): Promise<string[]> {
  const ids: string[] = []
  for (const r of rows) {
    const row = await tx.outboxMessage.create({
      data: {
        channel: r.channel,
        to: r.to.slice(0, 191),
        subject: r.subject?.slice(0, 200),
        body: r.body,
        source: r.source.slice(0, 30),
        sourceId: r.sourceId,
        status: r.channel === "EMAIL" ? "QUEUED" : "NOT_SENT",
      } as never,
      select: { id: true, status: true },
    })
    if (row.status === "QUEUED") ids.push(row.id)
  }
  return ids
}

/** Sends queued emails. Run it only after the transaction committed. */
export async function flushOutbox(tenantId: string, ids: string[]) {
  if (!ids.length) return
  const db = forTenant(tenantId)
  const rows = await db.outboxMessage.findMany({
    where: { id: { in: ids }, status: "QUEUED", channel: "EMAIL" },
  })
  for (const r of rows) {
    const result = await sendEmail({
      to: r.to,
      subject: r.subject ?? "Blue Ocean",
      text: r.body,
    })
    await db.outboxMessage.update({
      where: { id: r.id },
      data: {
        status: result.status,
        providerId: result.providerId ?? null,
        error: result.error ?? null,
        sentAt: result.status === "SENT" ? new Date() : null,
      },
    })
  }
}

/** Queues delivery of outbox ids after commit (inline without Inngest). */
export async function deliverAfterCommit(tenantId: string, ids: string[]) {
  if (ids.length) await enqueue("outbox/send", { tenantId, ids })
}

export type NotifyInput = {
  userIds: string[]
  type: NotificationType
  title: string
  detail?: string
  link?: string
  channels: Channel[]
  /** Email text; defaults to title + detail. */
  email?: { subject?: string; body?: string }
  source?: string
  sourceId?: string
}

/**
 * Portal notifications plus queued email/SMS/WhatsApp for each user.
 * Returns the outbox ids to pass to `deliverAfterCommit` once committed.
 */
export async function notifyUsers(
  tx: TenantTx,
  input: NotifyInput,
): Promise<string[]> {
  const userIds = [...new Set(input.userIds)]
  if (!userIds.length) return []
  const users = await tx.user.findMany({
    // Record-only staff have no portal to read a notice in.
    where: { id: { in: userIds }, status: { not: "NO_LOGIN" } },
    select: { id: true, email: true, phone: true },
  })
  if (input.channels.includes("Portal"))
    await tx.notification.createMany({
      data: users.map((u) => ({
        userId: u.id,
        type: input.type,
        title: input.title.slice(0, 200),
        detail: input.detail?.slice(0, 255),
        link: input.link?.slice(0, 255),
      })) as never,
    })
  const subject = input.email?.subject ?? input.title
  const body =
    input.email?.body ??
    [input.title, input.detail].filter(Boolean).join("\n\n")
  const source = input.source ?? input.type
  const rows: OutboxRow[] = []
  for (const u of users) {
    if (input.channels.includes("Email") && u.email)
      rows.push({
        channel: "EMAIL",
        to: u.email,
        subject,
        body,
        source,
        sourceId: input.sourceId,
      })
    if (input.channels.includes("SMS") && u.phone)
      rows.push({
        channel: "SMS",
        to: u.phone,
        body,
        source,
        sourceId: input.sourceId,
      })
    if (input.channels.includes("WhatsApp") && u.phone)
      rows.push({
        channel: "WHATSAPP",
        to: u.phone,
        body,
        source,
        sourceId: input.sourceId,
      })
  }
  return queueMessages(tx, rows)
}
