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
import {
  attendanceOverview,
  batchRates,
  lowAttendance,
  studentAttendance,
  studentRates,
} from "./attendance-stats"

type M = "PRESENT" | "LATE" | "ABSENT" | "EXCUSED"

describe("attendance numbers", () => {
  let admin: Context
  let c1: string
  let c2: string
  let ayesha: string
  let sara: string
  let day = 0

  /** A past class in `batchId` with these marks; days apart so order is clear. */
  async function heldClass(
    batchId: string,
    marks: Record<string, M>,
    status: "COMPLETED" | "CANCELLED" = "COMPLETED",
  ) {
    day++
    const startsAt = new Date(Date.UTC(2026, 0, day, 4))
    const s = await prisma.classSession.create({
      data: {
        tenantId: admin.tenantId,
        batchId,
        startsAt,
        endsAt: new Date(startsAt.getTime() + 2 * 3_600_000),
        topic: `Class ${day}`,
        status,
      },
    })
    await prisma.attendance.createMany({
      data: Object.entries(marks).map(([studentId, mark]) => ({
        tenantId: admin.tenantId,
        sessionId: s.id,
        studentId,
        mark,
      })),
    })
  }

  beforeEach(async () => {
    day = 0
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
    const ids: string[] = []
    for (const code of ["C1", "C2"]) {
      const b = await createBatchFor(admin, {
        code,
        courseId: c.data.id,
        intakeId: i.data.id,
        roomId: "",
        mode: "Full-time",
        capacity: 25,
        start: "2090-09-21",
        end: "2091-09-20",
      })
      if (!b.ok) throw new Error(b.error)
      ids.push(b.data.id)
    }
    ;[c1, c2] = ids as [string, string]
    const people: string[] = []
    for (const [n, name, batchId] of [
      [1, "Ayesha Khan", c1],
      [2, "Sara Ali", c2],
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
      people.push(s.data.id)
    }
    ;[ayesha, sara] = people as [string, string]
  })

  it("counts present and late as attended and leaves excused and cancelled classes out", async () => {
    for (const mark of [
      "PRESENT",
      "PRESENT",
      "LATE",
      "ABSENT",
      "EXCUSED",
    ] as const)
      await heldClass(c1, { [ayesha]: mark })
    await heldClass(c1, { [ayesha]: "ABSENT" }, "CANCELLED")

    expect((await studentRates(admin)).get(ayesha)).toBe(75)
    expect((await batchRates(admin)).get(c1)).toEqual({ rate: 75, sessions: 5 })
    const mine = await studentAttendance(admin, ayesha)
    expect(mine).toMatchObject({
      rate: 75,
      counts: { Present: 2, Late: 1, Absent: 1, Excused: 1 },
    })
    expect(mine.rows[0]).toMatchObject({ topic: "Class 5", mark: "Excused" })
  })

  it("lists students below the limit, lowest first", async () => {
    for (const mark of ["PRESENT", "ABSENT"] as const)
      await heldClass(c1, { [ayesha]: mark })
    for (const mark of [
      "PRESENT",
      "PRESENT",
      "PRESENT",
      "PRESENT",
      "ABSENT",
    ] as const)
      await heldClass(c2, { [sara]: mark })

    expect(await lowAttendance(admin)).toEqual([
      expect.objectContaining({
        name: "Ayesha Khan",
        studentNo: "BO-0001",
        rate: 50,
        batch: "C1",
      }),
    ])
    const overview = await attendanceOverview(admin)
    expect(overview).toMatchObject({ overall: 71, classesMarked: 7 })
    expect(overview.batches).toEqual([
      expect.objectContaining({ code: "C1", rate: 50, sessions: 2 }),
      expect.objectContaining({ code: "C2", rate: 80, sessions: 5 }),
    ])
  })

  it("keeps a trainer's numbers to their own batches", async () => {
    await heldClass(c1, { [ayesha]: "PRESENT" })
    await heldClass(c2, { [sara]: "ABSENT" })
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
      switches: {},
      batchIds: [c1],
    })
    if (!t.ok) throw new Error(t.error)
    const account = await makeAccount("usman@example.com")
    await prisma.user.updateMany({
      where: { email: "usman@example.com" },
      data: { authUserId: account.id, status: "ACTIVE" },
    })
    const trainer = await buildContext({ authUserId: account.id })

    expect([...(await studentRates(trainer)).keys()]).toEqual([ayesha])
    expect((await studentAttendance(trainer, sara)).rows).toEqual([])
    expect(
      (await attendanceOverview(trainer)).batches.map((b) => b.code),
    ).toEqual(["C1"])
  })
})
