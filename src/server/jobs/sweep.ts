import "server-only"
import { campusClock } from "@/lib/time"
import { prisma } from "@/server/db/prisma"
import { sendDueAnnouncements } from "@/server/modules/comms/announcements"
import { runDailyReminders } from "@/server/modules/comms/notifications"

// Timed work without a job server: scheduled announcements that are due and
// the daily reminders. Started by the daily cron (vercel.json) and, in
// between, by people using the portal. Every step claims its work first, so
// running it twice sends nothing twice.

/** Reminders go out from this campus time on. */
const REMINDERS_FROM = "08:00"

async function dailyReminders(tenantId: string, now: Date) {
  const clock = campusClock(now)
  if (clock.time < REMINDERS_FROM) return
  const today = new Date(clock.date)
  const before = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { remindersOn: true },
  })
  const { count } = await prisma.tenant.updateMany({
    where: {
      id: tenantId,
      OR: [{ remindersOn: null }, { remindersOn: { lt: today } }],
    },
    data: { remindersOn: today },
  })
  if (!count) return
  try {
    await runDailyReminders(tenantId, clock.date)
  } catch (error) {
    // Give the day back so the next run tries again; what went out is skipped.
    await prisma.tenant.updateMany({
      where: { id: tenantId },
      data: { remindersOn: before?.remindersOn ?? null },
    })
    throw error
  }
}

/** Does whatever timed work is due for one institute. */
export async function sweepTenant(tenantId: string, now = new Date()) {
  await sendDueAnnouncements(tenantId, now)
  await dailyReminders(tenantId, now)
}

/** All institutes; one that fails does not stop the others. */
export async function sweepAll(now = new Date()) {
  const tenants = await prisma.tenant.findMany({ select: { id: true } })
  let failed = 0
  for (const { id } of tenants)
    try {
      await sweepTenant(id, now)
    } catch (error) {
      failed++
      console.error("[sweep]", id, error)
    }
  return { institutes: tenants.length, failed }
}

const EVERY_MS = 60_000
const lastRun = new Map<string, number>()

/**
 * The same for a portal visit, after its page is sent: at most once a minute
 * on each server. Only on the deployed app, so a developer's copy never
 * sends anything by itself.
 */
export async function sweepOnVisit(tenantId: string) {
  if (process.env.NODE_ENV !== "production") return
  const now = Date.now()
  if (now - (lastRun.get(tenantId) ?? 0) < EVERY_MS) return
  lastRun.set(tenantId, now)
  try {
    await sweepTenant(tenantId)
  } catch (error) {
    console.error("[sweep]", tenantId, error)
  }
}
