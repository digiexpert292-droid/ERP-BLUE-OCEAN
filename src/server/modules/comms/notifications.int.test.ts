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
    delete process.env.BREVO_API_KEY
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

  it("reminds the student and a guardian with portal access of a fee, once", async () => {
    const s = await signInStudent(world, 1)
    const tenantId = world.admin.tenantId
    const role = await prisma.role.findFirstOrThrow({
      where: { key: "parent" },
    })
    const addGuardian = async (n: number, portalAccess: boolean) => {
      const email = `g${n}@example.com`
      const user = await prisma.user.create({
        data: {
          tenantId,
          name: `G${n}`,
          email,
          status: "ACTIVE",
          roleId: role.id,
        },
      })
      await prisma.guardian.create({
        data: {
          tenantId,
          userId: user.id,
          name: `G${n}`,
          phone: "1",
          students: {
            create: {
              tenantId,
              studentId: s.id,
              relation: "Father",
              portalAccess,
            },
          },
        },
      })
      return user.id
    }
    const parent = await addGuardian(1, true)
    const noAccess = await addGuardian(2, false)
    const invoice = await prisma.invoice.create({
      data: {
        tenantId,
        number: "INV-T-1",
        studentId: s.id,
        status: "ISSUED",
        issuedOn: new Date("2090-09-01"),
        lines: [],
        subtotal: 9000,
        total: 9000,
        instalments: {
          create: {
            tenantId,
            seq: 1,
            label: "First",
            dueOn: new Date(TODAY),
            amount: 9000,
          },
        },
      },
      include: { instalments: true },
    })
    const first = await runDailyReminders(tenantId, TODAY)
    expect(first.fees).toBe(2)
    expect((await runDailyReminders(tenantId, TODAY)).fees).toBe(0)
    const sent = await prisma.notification.findMany({ where: { type: "Fees" } })
    expect(sent.map((n) => n.userId).sort()).toEqual(
      [s.ctx.viewer!.membershipId, parent].sort(),
    )
    expect(sent.map((n) => n.userId)).not.toContain(noAccess)
    expect(sent.find((n) => n.userId === parent)).toMatchObject({
      link: expect.stringMatching(/^\/parent\/fees/),
      detail: expect.stringContaining("Student 1"),
    })
    const row = await prisma.instalment.findUniqueOrThrow({
      where: { id: invoice.instalments[0]!.id },
    })
    expect(row.remindedAt).not.toBeNull()
  })
})
