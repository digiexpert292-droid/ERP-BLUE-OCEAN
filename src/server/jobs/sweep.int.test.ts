import { beforeEach, describe, expect, it } from "vitest"
import { prisma } from "@/server/db/prisma"
import { addDays, campusInstant, campusToday } from "@/lib/time"
import { lmsWorld, signInStudent, type LmsWorld } from "@/test/lms-fixture"
import { saveAnnouncementFor } from "@/server/modules/comms/announcements"
import { runDailyReminders } from "@/server/modules/comms/notifications"
import { sweepAll, sweepTenant } from "./sweep"

describe("timed work", () => {
  let w: LmsWorld
  const today = campusToday()

  beforeEach(async () => {
    delete process.env.BREVO_API_KEY
    delete process.env.INNGEST_EVENT_KEY
    w = await lmsWorld()
  })

  it("sends a scheduled announcement once, when its time has come", async () => {
    const s1 = await signInStudent(w, 1)
    const at = addDays(today, 1)
    const r = await saveAnnouncementFor(w.admin, {
      title: "Exam week",
      body: "Exam week starts on Monday.",
      audience: { kind: "Everyone" },
      channels: ["Portal"],
      sendAt: `${at}T09:00`,
      send: true,
    })
    expect(r).toMatchObject({ ok: true, data: { status: "Scheduled" } })
    const count = () =>
      prisma.notification.count({
        where: { userId: s1.ctx.viewer!.membershipId, type: "Announcement" },
      })
    await sweepTenant(w.admin.tenantId, campusInstant(at, "08:59"))
    expect(await count()).toBe(0)
    const due = campusInstant(at, "09:00")
    await Promise.all([sweepAll(due), sweepTenant(w.admin.tenantId, due)])
    expect(await count()).toBe(1)
  })

  it("runs the reminders once a day, from 8 in the morning", async () => {
    const on = async () =>
      (
        await prisma.tenant.findUniqueOrThrow({
          where: { id: w.admin.tenantId },
        })
      ).remindersOn
        ?.toISOString()
        .slice(0, 10)
    await prisma.tenant.updateMany({ data: { remindersOn: null } })
    await sweepTenant(w.admin.tenantId, campusInstant(today, "07:59"))
    expect(await on()).toBeUndefined()
    await sweepTenant(w.admin.tenantId, campusInstant(today, "08:00"))
    expect(await on()).toBe(today)
  })

  it("warns of low attendance once a week, and never someone who finished", async () => {
    const s1 = await signInStudent(w, 1)
    await prisma.batch.updateMany({
      data: {
        startDate: new Date(addDays(today, -60)),
        endDate: new Date(addDays(today, 90)),
      },
    })
    const session = await prisma.classSession.create({
      data: {
        tenantId: w.admin.tenantId,
        batchId: w.batchId,
        topic: "Loops",
        status: "COMPLETED",
        startsAt: campusInstant(addDays(today, -3), "09:00"),
        endsAt: campusInstant(addDays(today, -3), "10:00"),
      },
    })
    await prisma.attendance.create({
      data: {
        tenantId: w.admin.tenantId,
        sessionId: session.id,
        studentId: s1.id,
        mark: "ABSENT",
      },
    })
    const run = (n: number) =>
      runDailyReminders(w.admin.tenantId, addDays(today, n))
    let sent = 0
    for (let n = 0; n < 14; n++) sent += (await run(n)).attendance
    // Fourteen days touch two or three calendar weeks.
    expect([2, 3]).toContain(sent)
    await prisma.enrolment.updateMany({ data: { status: "COMPLETED" } })
    expect((await run(30)).attendance).toBe(0)
  })
})
