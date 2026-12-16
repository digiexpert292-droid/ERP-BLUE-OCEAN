import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import {
  createBatchFor,
  createIntakeFor,
} from "@/server/modules/academics/batches"
import {
  createCourseFor,
  createProgrammeFor,
} from "@/server/modules/academics/courses"
import { createStudentFor } from "@/server/modules/students/students"
import { createTrainerFor } from "@/server/modules/trainers/trainers"
import { resetDb } from "@/test/db-reset"
import { makeAccount } from "@/test/factories"
import { saveAttendanceFor } from "./attendance"
import { getSession } from "./sessions"

const HOUR = 3_600_000
const LONG_AGO = new Date("2020-01-01T00:00:00Z")

describe("taking attendance", () => {
  let admin: Context
  let batchId: string
  let ayesha: string
  let sara: string

  /** A class that started `hoursAgo` hours ago and lasted two hours. */
  async function classAgo(
    hoursAgo: number,
    status: "SCHEDULED" | "CANCELLED" = "SCHEDULED",
  ) {
    const startsAt = new Date(Date.now() - hoursAgo * HOUR)
    const s = await prisma.classSession.create({
      data: {
        tenantId: admin.tenantId,
        batchId,
        startsAt,
        endsAt: new Date(startsAt.getTime() + 2 * HOUR),
        topic: "Loops",
        status,
      },
    })
    return s.id
  }

  async function trainer(switches: Record<string, boolean>) {
    const t = await createTrainerFor(admin, {
      name: "Usman Tariq",
      email: "usman@example.com",
      phone: "+92 301 1111111",
      type: "Visiting",
      qualification: "MS CS",
      subjects: "Programming",
      ratePerHour: "2500",
      monthlySalary: "",
      city: "Lahore",
      switches,
      batchIds: [],
    })
    if (!t.ok) throw new Error(t.error)
    await prisma.batchTrainer.create({
      data: {
        tenantId: admin.tenantId,
        batchId,
        trainerId: t.data.id,
        isMain: true,
      },
    })
    const account = await makeAccount("usman@example.com")
    await prisma.user.updateMany({
      where: { email: "usman@example.com" },
      data: { authUserId: account.id, status: "ACTIVE" },
    })
    return buildContext({ authUserId: account.id })
  }

  const both = (a: string, b: string) => [
    { studentId: ayesha, mark: a },
    { studentId: sara, mark: b },
  ]

  beforeEach(async () => {
    await resetDb()
    await seed(prisma, "Seed@12345")
    admin = await buildContext({ authUserId: SEED_ACCOUNTS.superAdmin.id })
    const p = await createProgrammeFor(admin, {
      level: 4,
      name: "HNC",
      short: "HNC",
      equivalent: "",
      durationMonths: 12,
      progression: "",
    })
    if (!p.ok) throw new Error(p.error)
    const c = await createCourseFor(admin, {
      code: "HNC-COM",
      name: "HNC Computing",
      programmeId: p.data.id,
      pathway: "Computing",
      credits: 120,
      units: "",
      status: "Active",
    })
    if (!c.ok) throw new Error(c.error)
    const i = await createIntakeFor(admin, {
      name: "Fall 2090",
      start: "2090-09-21",
      end: "2091-09-20",
      isOpen: true,
    })
    if (!i.ok) throw new Error(i.error)
    const b = await createBatchFor(admin, {
      code: "C1",
      courseId: c.data.id,
      intakeId: i.data.id,
      roomId: "",
      mode: "Full-time",
      capacity: 25,
      start: "2090-09-21",
      end: "2091-09-20",
    })
    if (!b.ok) throw new Error(b.error)
    batchId = b.data.id
    const ids: string[] = []
    for (const [n, name] of [
      [1, "Ayesha Khan"],
      [2, "Sara Ali"],
    ] as const) {
      const s = await createStudentFor(admin, {
        name,
        fatherName: "Imran Khan",
        gender: "Female",
        dob: "2005-04-12",
        cnic: `34101-123456${n}-2`,
        phone: "+92 300 1234567",
        email: `s${n}@example.com`,
        address: "House 12",
        city: "Gujranwala",
        country: "Pakistan",
        guardianName: "",
        guardianRelation: "",
        guardianPhone: "",
        guardianEmail: "",
        parentPortal: false,
        courseId: c.data.id,
        batchId,
        notes: "",
      })
      if (!s.ok) throw new Error(s.error)
      ids.push(s.data.id)
    }
    ;[ayesha, sara] = ids as [string, string]
    // Both were enrolled long before the classes below.
    await prisma.enrolment.updateMany({ data: { enrolledOn: LONG_AGO } })
  })

  it("saves one mark per student, replaces them on a second save, and completes the class", async () => {
    const sessionId = await classAgo(3)
    expect(
      await saveAttendanceFor(admin, {
        sessionId,
        marks: both("Present", "Absent"),
      }),
    ).toMatchObject({ ok: true, data: { saved: 2, absent: 1 } })
    expect(
      await saveAttendanceFor(admin, {
        sessionId,
        marks: both("Late", "Present"),
      }),
    ).toMatchObject({ ok: true, data: { absent: 0 } })

    expect(await prisma.attendance.count()).toBe(2)
    const detail = await getSession(admin, sessionId)
    expect(detail?.roster.map((r) => r.mark)).toEqual(["Late", "Present"])
    expect(detail?.status).toBe("Completed")
    expect(
      await prisma.auditLog.count({ where: { module: "attendance" } }),
    ).toBe(2)
  })

  it("needs every roster student and no one else", async () => {
    const sessionId = await classAgo(3)
    expect(
      await saveAttendanceFor(admin, {
        sessionId,
        marks: [{ studentId: ayesha, mark: "Present" }],
      }),
    ).toMatchObject({ ok: false, error: "Mark every student before saving." })

    // Sara joined after this class, so she is not on its roster.
    await prisma.enrolment.updateMany({
      where: { studentId: sara },
      data: { enrolledOn: new Date() },
    })
    const old = await classAgo(72)
    expect(
      await saveAttendanceFor(admin, {
        sessionId: old,
        marks: both("Present", "Present"),
      }),
    ).toMatchObject({
      ok: false,
      error: "A marked student is not on this class's roster.",
    })
    expect(
      await saveAttendanceFor(admin, {
        sessionId: old,
        marks: [{ studentId: ayesha, mark: "Present" }],
      }),
    ).toMatchObject({ ok: true })
  })

  it("refuses a cancelled class and one that has not started", async () => {
    const cancelled = await classAgo(3, "CANCELLED")
    expect(
      await saveAttendanceFor(admin, {
        sessionId: cancelled,
        marks: both("Present", "Present"),
      }),
    ).toMatchObject({
      ok: false,
      error: "This class was cancelled, so attendance is not taken.",
    })
    const future = await classAgo(-5)
    expect(
      await saveAttendanceFor(admin, {
        sessionId: future,
        marks: both("Present", "Present"),
      }),
    ).toMatchObject({
      ok: false,
      error: "Attendance opens when the class starts.",
    })
  })

  it("lets a trainer mark with the switch, and change old marks only with edit-late", async () => {
    const noTake = await trainer({ "attendance.take": false })
    const recent = await classAgo(3)
    expect(
      await saveAttendanceFor(noTake, {
        sessionId: recent,
        marks: both("Present", "Present"),
      }),
    ).toMatchObject({
      ok: false,
      error: "You don't have permission to do this.",
    })

    await prisma.userSwitch.updateMany({
      where: { key: "attendance.take" },
      data: { enabled: true },
    })
    await prisma.userSwitch.updateMany({
      where: { key: "attendance.edit_late" },
      data: { enabled: false },
    })
    expect(
      await saveAttendanceFor(noTake, {
        sessionId: recent,
        marks: both("Present", "Present"),
      }),
    ).toMatchObject({ ok: true })

    const twoDaysAgo = await classAgo(50)
    expect(
      await saveAttendanceFor(noTake, {
        sessionId: twoDaysAgo,
        marks: both("Present", "Absent"),
      }),
    ).toMatchObject({
      ok: false,
      error: "You don't have permission to do this.",
    })
    await prisma.userSwitch.updateMany({
      where: { key: "attendance.edit_late" },
      data: { enabled: true },
    })
    expect(
      await saveAttendanceFor(noTake, {
        sessionId: twoDaysAgo,
        marks: both("Present", "Absent"),
      }),
    ).toMatchObject({ ok: true })
  })
})
