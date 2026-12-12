import "server-only"
import { prisma } from "@/server/db/prisma"
import { flushOutbox } from "@/server/modules/comms/deliver"
import type { JobData, JobName } from "./client"

// What each job does. Shared by the inline runner and the Inngest functions.

/** Institutes a cron job runs for (all active ones unless one is named). */
async function tenantIds(tenantId?: string) {
  if (tenantId) return [tenantId]
  const rows = await prisma.tenant.findMany({ select: { id: true } })
  return rows.map((r) => r.id)
}

type Handlers = { [N in JobName]: (data: JobData[N]) => Promise<unknown> }

const handlers: Handlers = {
  "outbox/send": ({ tenantId, ids }) => flushOutbox(tenantId, ids),
  "announcements/due": async ({ tenantId }) => {
    const { sendDueAnnouncements } =
      await import("@/server/modules/comms/announcements")
    for (const id of await tenantIds(tenantId))
      await sendDueAnnouncements(id, new Date())
  },
  "reminders/daily": async ({ tenantId }) => {
    const { runDailyReminders } =
      await import("@/server/modules/comms/notifications")
    const { campusToday } = await import("@/lib/time")
    for (const id of await tenantIds(tenantId))
      await runDailyReminders(id, campusToday())
  },
}

export async function runJob<N extends JobName>(name: N, data: JobData[N]) {
  return (handlers[name] as (d: JobData[N]) => Promise<unknown>)(data)
}
