import { beforeEach, describe, expect, it } from "vitest"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { createTrainerFor } from "@/server/modules/trainers/trainers"
import { addDays, campusToday } from "@/lib/time"
import { makeAccount } from "@/test/factories"
import {
  lmsWorld,
  signInStudent,
  signInTrainer,
  type LmsWorld,
} from "@/test/lms-fixture"
import { saveAttendanceFor } from "./attendance"
import {
  cancelSessionFor,
  getSession,
  listSessions,
  restoreSessionFor,
} from "./sessions"

const HOUR = 3_600_000
const today = campusToday()
const day = (n: number) => new Date(`${addDays(today, n)}T00:00:00Z`)

describe("class cover and restoring a class", () => {
  let world: LmsWorld
  let trainer: Context
  let other: Context
  let student: string

  const session = (startsIn: number, data: Record<string, unknown> = {}) =>
    prisma.classSession.create({
      data: {
        tenantId: world.admin.tenantId,
        batchId: world.batchId,
        startsAt: new Date(Date.now() + startsIn * HOUR),
        endsAt: new Date(Date.now() + (startsIn + 1) * HOUR),
        topic: "Loops",
        ...data,
      },
    })

  beforeEach(async () => {
    world = await lmsWorld()
    student = (await signInStudent(world, 1)).id
    await prisma.enrolment.updateMany({ data: { enrolledOn: day(-50) } })
    trainer = await signInTrainer(world)
    const email = "sara@example.com"
    const made = await createTrainerFor(world.admin, {
      name: "Sara Malik",
      email,
      phone: "+92 301 2222222",
      type: "Visiting",
      qualification: "MS CS",
      subjects: "Networking",
      ratePerHour: "2000",
      monthlySalary: "",
      city: "Lahore",
      switches: {},
      batchIds: [],
    })
    if (!made.ok) throw new Error(made.error)
    const account = await makeAccount(email)
    await prisma.user.updateMany({
      where: { email },
      data: { authUserId: account.id, status: "ACTIVE" },
    })
    other = await buildContext({ authUserId: account.id })
  })

  const leave = (status: "APPROVED" | "PENDING") =>
    prisma.leaveRequest.create({
      data: {
        tenantId: world.admin.tenantId,
        userId: trainer.viewer!.membershipId,
        coverUserId: other.viewer!.membershipId,
        type: "CASUAL",
        fromDate: day(-1),
        toDate: day(1),
        days: 2,
        reason: "Family matter",
        status,
      },
    })
  const mark = (ctx: Context, sessionId: string) =>
    saveAttendanceFor(ctx, {
      sessionId,
      marks: [{ studentId: student, mark: "Present" }],
    })

  it("lets the cover trainer open the class, mark it and earn the hours", async () => {
    const own = await prisma.trainer.findFirstOrThrow({
      where: { userId: trainer.viewer!.membershipId },
    })
    const s = await session(-0.5, { trainerId: own.id })
    const later = await session(24 * 5)
    expect(await getSession(other, s.id)).toBeNull()
    await leave("PENDING")
    expect(await getSession(other, s.id)).toBeNull()
    expect(await mark(other, s.id)).toMatchObject({ ok: false })

    await prisma.leaveRequest.updateMany({ data: { status: "APPROVED" } })
    expect(await getSession(other, s.id)).toMatchObject({
      coverFor: "Usman Tariq",
      roster: [{ studentId: student }],
    })
    const mine = await listSessions(other, {
      from: addDays(today, -3),
      to: addDays(today, 10),
    })
    expect(mine.map((x) => x.id)).toEqual([s.id])
    // Not a class after the leave, and not the right to move or cancel one.
    expect(await mark(other, later.id)).toMatchObject({ ok: false })
    expect(await getSession(other, later.id)).toBeNull()
    const next = await session(1)
    expect(
      await cancelSessionFor(other, {
        sessionId: next.id,
        reason: "No reason",
      }),
    ).toMatchObject({ ok: false })

    expect(await mark(other, s.id)).toMatchObject({ ok: true })
    const cover = await prisma.trainer.findFirstOrThrow({
      where: { userId: other.viewer!.membershipId },
    })
    expect(
      (await prisma.classSession.findUniqueOrThrow({ where: { id: s.id } }))
        .trainerId,
    ).toBe(cover.id)
    expect(await getSession(trainer, s.id)).toMatchObject({ coverFor: null })
  })

  it("puts a cancelled class back and tells the students and the trainer", async () => {
    const s = await session(48)
    await cancelSessionFor(world.admin, {
      sessionId: s.id,
      reason: "By mistake",
    })
    expect(await restoreSessionFor(other, { sessionId: s.id })).toMatchObject({
      ok: false,
    })
    expect(
      await restoreSessionFor(world.admin, { sessionId: s.id }),
    ).toMatchObject({ ok: true })
    expect(await getSession(world.admin, s.id)).toMatchObject({
      status: "Scheduled",
      cancelReason: null,
    })
    expect(
      await restoreSessionFor(world.admin, { sessionId: s.id }),
    ).toMatchObject({ ok: false, error: "This class is not cancelled." })
    const told = await prisma.notification.findMany({
      where: { userId: trainer.viewer!.membershipId },
      orderBy: { createdAt: "asc" },
    })
    expect(told.map((n) => n.detail)).toEqual([
      expect.stringContaining("is cancelled"),
      expect.stringContaining("takes place after all"),
    ])
    expect(told[0]!.link).toBe(`/trainer/classes/${s.id}`)
  })

  it("refuses when something else took the time, or a trainer is too late", async () => {
    const s = await session(48)
    await cancelSessionFor(world.admin, { sessionId: s.id, reason: "Mistake" })
    const inPlace = await session(48)
    expect(
      await restoreSessionFor(world.admin, { sessionId: s.id }),
    ).toMatchObject({ ok: false, error: /Move one of the two/ })
    await prisma.classSession.delete({ where: { id: inPlace.id } })

    await prisma.classSession.update({
      where: { id: s.id },
      data: {
        startsAt: new Date(Date.now() - 3 * HOUR),
        endsAt: new Date(Date.now() - 2 * HOUR),
      },
    })
    await prisma.userSwitch.updateMany({
      where: {
        userId: trainer.viewer!.membershipId,
        key: "classes.schedule",
      },
      data: { enabled: true },
    })
    expect(await restoreSessionFor(trainer, { sessionId: s.id })).toMatchObject(
      { ok: false, error: /Ask the office/ },
    )
    expect(
      await restoreSessionFor(world.admin, { sessionId: s.id }),
    ).toMatchObject({ ok: true })
  })
})
