import { beforeEach, describe, expect, it } from "vitest"
import { campusInstant, campusToday } from "@/lib/time"
import type { Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { lmsWorld, type LmsWorld } from "@/test/lms-fixture"
import {
  attendanceMonth,
  attendanceToday,
  checkInFor,
  checkOutFor,
  correctAttendanceFor,
  hoursTaught,
} from "./attendance"
import { addStaff, addTrainer, type Person } from "./test-world"

const DAY = "2026-11-02"
const at = (time: string) => campusInstant(DAY, time)

describe("staff attendance", () => {
  let world: LmsWorld
  let admin: Context
  let sara: Person

  beforeEach(async () => {
    world = await lmsWorld()
    admin = world.admin
    sara = await addStaff(admin, "Sara Malik")
  })

  it("refuses a second check-in on the same day", async () => {
    expect(await checkInFor(sara.ctx, at("08:55"))).toMatchObject({
      ok: true,
      data: { late: false },
    })
    expect(await checkInFor(sara.ctx, at("09:30"))).toMatchObject({
      ok: false,
      error: "You have already checked in today.",
    })
  })

  it("refuses a check-out before the check-in", async () => {
    await checkInFor(sara.ctx, at("10:00"))
    expect(await checkOutFor(sara.ctx, at("09:00"))).toMatchObject({
      ok: false,
    })
    expect(await checkOutFor(sara.ctx, at("17:05"))).toMatchObject({
      ok: true,
    })
  })

  it("marks a check-in after 09:15 late", async () => {
    await checkInFor(sara.ctx, at("09:16"))
    const row = await admin.db.staffAttendance.findFirstOrThrow()
    expect(row).toMatchObject({
      status: "LATE",
      checkIn: "09:16",
      source: "web",
    })
  })

  it("counts lateness from the office hours in Settings, not 09:00", async () => {
    const t = await prisma.tenant.findUniqueOrThrow({
      where: { id: admin.tenantId },
      select: { settings: true },
    })
    await prisma.tenant.update({
      where: { id: admin.tenantId },
      data: {
        settings: {
          ...(t.settings as object),
          officeHours: { start: "12:00", end: "20:00", graceMinutes: 0 },
        },
      },
    })
    expect(await checkInFor(sara.ctx, at("11:55"))).toMatchObject({
      ok: true,
      data: { late: false },
    })
    await prisma.staffAttendance.deleteMany()
    expect(await checkInFor(sara.ctx, at("13:00"))).toMatchObject({
      ok: true,
      data: { late: true },
    })
    // Today's register measures from 12:00: 13:00 is 60 minutes late.
    await correctAttendanceFor(admin, {
      userId: sara.userId,
      date: campusToday(),
      status: "Late",
      checkIn: "13:00",
      note: "Arrived at one",
    })
    const today = await attendanceToday(admin)
    expect(today.find((r) => r.userId === sara.userId)).toMatchObject({
      status: "Late",
      lateBy: 60,
    })
  })

  it("needs the arrival time for Late and keeps no times for Absent", async () => {
    const base = {
      userId: sara.userId,
      date: campusToday(),
      note: "Corrected by HR",
    }
    expect(
      await correctAttendanceFor(admin, { ...base, status: "Late" }),
    ).toMatchObject({
      ok: false,
      fieldErrors: { checkIn: ["Enter the arrival time."] },
    })
    expect(
      await correctAttendanceFor(admin, {
        ...base,
        status: "Absent",
        checkIn: "09:00",
        checkOut: "17:00",
      }),
    ).toMatchObject({ ok: true })
    expect(await admin.db.staffAttendance.findFirstOrThrow()).toMatchObject({
      status: "ABSENT",
      checkIn: null,
      checkOut: null,
    })
  })

  it("refuses a correction without a note, and records who corrected", async () => {
    const base = {
      userId: sara.userId,
      date: campusToday(),
      status: "Present",
      checkIn: "08:58",
    }
    expect(
      await correctAttendanceFor(admin, { ...base, note: "" }),
    ).toMatchObject({ ok: false })
    expect(
      await correctAttendanceFor(admin, {
        ...base,
        note: "Forgot to check in",
      }),
    ).toMatchObject({ ok: true })
    const row = await admin.db.staffAttendance.findFirstOrThrow()
    expect(row).toMatchObject({
      source: "manual",
      editedById: admin.viewer!.membershipId,
    })
    const today = await attendanceToday(admin)
    expect(today.find((t) => t.userId === sara.userId)).toMatchObject({
      status: "Present",
      checkIn: "08:58",
    })
    // A staff member without the "staff" row cannot correct.
    expect(
      await correctAttendanceFor(sara.ctx, { ...base, note: "Changed it" }),
    ).toMatchObject({ ok: false })
  })

  it("counts a trainer's hours from COMPLETED sessions in the month only", async () => {
    const usman = await addTrainer(admin, "Usman Tariq")
    const session = (
      start: Date,
      hours: number,
      status: "COMPLETED" | "SCHEDULED",
    ) =>
      prisma.classSession.create({
        data: {
          tenantId: admin.tenantId,
          batchId: world.batchId,
          trainerId: usman.recordId,
          startsAt: start,
          endsAt: new Date(start.getTime() + hours * 3_600_000),
          topic: "Class",
          status,
        },
      })
    await session(campusInstant("2026-11-03", "10:00"), 2, "COMPLETED")
    await session(campusInstant("2026-11-30", "18:00"), 1.5, "COMPLETED")
    await session(campusInstant("2026-11-04", "10:00"), 2, "SCHEDULED")
    await session(campusInstant("2026-12-01", "10:00"), 2, "COMPLETED")
    await session(campusInstant("2026-10-31", "23:00"), 3, "COMPLETED")
    const rows = await attendanceMonth(admin, "2026-11")
    expect(rows.find((r) => r.userId === usman.userId)?.hoursTaught).toBe(3.5)
  })

  it("leaves out a class that was marked but is still running", async () => {
    const nida = await addTrainer(admin, "Nida Shah")
    await prisma.classSession.create({
      data: {
        tenantId: admin.tenantId,
        batchId: world.batchId,
        trainerId: nida.recordId,
        startsAt: new Date(),
        endsAt: new Date(Date.now() + 2 * 3_600_000),
        topic: "Class",
        status: "COMPLETED",
      },
    })
    const hours = await hoursTaught(admin.db, campusToday().slice(0, 7))
    expect(hours.get(nida.userId)).toBeUndefined()
  })
})
