import { beforeEach, describe, expect, it } from "vitest"
import { addDays, campusInstant } from "@/lib/time"
import { prisma } from "@/server/db/prisma"
import { cancelSessionFor } from "@/server/modules/schedule/sessions"
import { lmsWorld, signInStudent, type LmsWorld } from "@/test/lms-fixture"
import { notifyUsers } from "./deliver"
import {
  markReadFor,
  myNotifications,
  notificationRules,
  runDailyReminders,
  saveRuleFor,
} from "./notifications"

const TODAY = "2090-10-01"

describe("notifications", () => {
  let world: LmsWorld

  beforeEach(async () => {
    delete process.env.RESEND_API_KEY
    delete process.env.INNGEST_EVENT_KEY
    world = await lmsWorld()
  })

  it("lets a user read and mark only their own notifications", async () => {
    const a = await signInStudent(world, 1)
    const b = await signInStudent(world, 2)
    const aUser = a.ctx.viewer!.membershipId
    const bUser = b.ctx.viewer!.membershipId
    await world.admin.db.$transaction(async (tx) => {
      await notifyUsers(tx, {
        userIds: [aUser],
        type: "Class",
        title: "For A",
        channels: ["Portal"],
      })
      await notifyUsers(tx, {
        userIds: [bUser],
        type: "Class",
        title: "For B",
        channels: ["Portal"],
      })
    })
    const mine = await myNotifications(a.ctx, {})
    expect(mine.items.map((n) => n.title)).toEqual(["For A"])
    expect(mine.unread).toBe(1)

    const bId = (await myNotifications(b.ctx, {})).items[0]!.id
    const r = await markReadFor(a.ctx, { ids: [bId] })
    expect(r).toEqual({ ok: true, data: { count: 0 } })
    expect((await myNotifications(b.ctx, {})).unread).toBe(1)

    expect(await markReadFor(a.ctx, { all: true })).toEqual({
      ok: true,
      data: { count: 1 },
    })
    expect((await myNotifications(a.ctx, {})).unread).toBe(0)
  })

  async function assignmentDueTomorrow() {
    await prisma.assignment.create({
      data: {
        tenantId: world.admin.tenantId,
        batchId: world.batchId,
        unit: "Unit 1 Programming",
        title: "Network report",
        instructions: "",
        dueAt: campusInstant(addDays(TODAY, 1), "23:59"),
        status: "PUBLISHED",
      },
    })
  }

  it("sends a daily reminder once even when the job runs twice", async () => {
    const s = await signInStudent(world, 1)
    await assignmentDueTomorrow()
    await runDailyReminders(world.admin.tenantId, TODAY)
    await runDailyReminders(world.admin.tenantId, TODAY)
    const mine = await myNotifications(s.ctx, {})
    expect(mine.items.map((n) => n.title)).toEqual([
      "Network report is due tomorrow",
    ])
    expect(await prisma.outboxMessage.count()).toBe(1)
  })

  it("sends nothing for a rule that is off", async () => {
    const s = await signInStudent(world, 1)
    await assignmentDueTomorrow()
    const saved = await saveRuleFor(world.admin, {
      key: "assignment-due",
      enabled: false,
      channels: ["Portal", "Email"],
    })
    expect(saved.ok).toBe(true)
    const rule = (await notificationRules(world.admin)).find(
      (r) => r.id === "assignment-due",
    )
    expect(rule?.enabled).toBe(false)
    await runDailyReminders(world.admin.tenantId, TODAY)
    expect((await myNotifications(s.ctx, {})).items).toHaveLength(0)
  })

  it("refuses a rule that is not in the catalogue", async () => {
    const r = await saveRuleFor(world.admin, {
      key: "made-up",
      enabled: true,
      channels: ["Portal"],
    })
    expect(r.ok).toBe(false)
  })

  it("tells the batch's students when a class is cancelled", async () => {
    const s = await signInStudent(world, 1)
    const other = await signInStudent(world, 2, world.otherBatchId)
    const startsAt = new Date(Date.now() + 3 * 86_400_000)
    const session = await prisma.classSession.create({
      data: {
        tenantId: world.admin.tenantId,
        batchId: world.batchId,
        startsAt,
        endsAt: new Date(startsAt.getTime() + 3_600_000),
        topic: "Loops",
      },
    })
    const r = await cancelSessionFor(world.admin, {
      sessionId: session.id,
      reason: "Trainer is unwell",
    })
    expect(r.ok).toBe(true)
    const mine = await myNotifications(s.ctx, {})
    expect(mine.items[0]?.title).toBe("C1: class changed")
    expect(mine.items[0]?.detail).toContain("cancelled")
    expect((await myNotifications(other.ctx, {})).items).toHaveLength(0)
  })
})
