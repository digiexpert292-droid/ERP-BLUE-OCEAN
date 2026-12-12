import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import {
  createBatchFor,
  createIntakeFor,
  getBatch,
} from "@/server/modules/academics/batches"
import {
  createCourseFor,
  createProgrammeFor,
} from "@/server/modules/academics/courses"
import { getStudent } from "@/server/modules/students/profile"
import { createStudentFor } from "@/server/modules/students/students"
import { resetDb } from "@/test/db-reset"
import { makeMember } from "@/test/factories"
import { enrolmentChoices, enrolStudentFor, listEnrolments } from "./enrolments"

const student = (n: number) => ({
  name: `Student ${n}`,
  fatherName: "Imran Khan",
  gender: "Female",
  dob: "2005-04-12",
  cnic: `34101-123456${n}-2`,
  phone: "+92 300 1234567",
  email: `s${n}@example.com`,
  address: "House 12, Model Town",
  city: "Gujranwala",
  country: "Pakistan",
  guardianName: "",
  guardianRelation: "Father",
  guardianPhone: "",
  guardianEmail: "",
  parentPortal: false,
  courseId: "",
  batchId: "",
  notes: "",
})

describe("enrolments", () => {
  let admin: Context
  let courseId: string
  let batchId: string
  let students: string[]

  beforeEach(async () => {
    await resetDb()
    await seed(prisma, "Seed@12345")
    admin = await buildContext({ authUserId: SEED_ACCOUNTS.superAdmin.id })
    const p = await createProgrammeFor(admin, {
      level: 4,
      name: "HNC",
      short: "HNC",
      equivalent: "",
      duration: "",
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
    courseId = c.data.id
    const i = await createIntakeFor(admin, {
      name: "Fall 2090",
      start: "2090-09-21",
      end: "2091-09-20",
      isOpen: true,
    })
    if (!i.ok) throw new Error(i.error)
    const b = await createBatchFor(admin, {
      code: "C1",
      courseId,
      intakeId: i.data.id,
      roomId: "",
      mode: "Full-time",
      capacity: 2,
      start: "2090-09-21",
      end: "2091-09-20",
    })
    if (!b.ok) throw new Error(b.error)
    batchId = b.data.id
    students = []
    for (const n of [1, 2, 3]) {
      const s = await createStudentFor(admin, student(n))
      if (!s.ok) throw new Error(s.error)
      students.push(s.data.id)
    }
  })

  it("enrols a student and shows it on the list, profile and batch", async () => {
    const res = await enrolStudentFor(admin, {
      studentId: students[0],
      courseId,
      batchId,
    })
    expect(res).toMatchObject({
      ok: true,
      data: { student: "BO-0001 Student 1", batch: "C1" },
    })

    expect(await listEnrolments(admin)).toEqual([
      expect.objectContaining({
        studentNo: "BO-0001",
        course: "HNC Computing",
        batch: "C1",
        intake: "Fall 2090",
        status: "Pending payment",
      }),
    ])
    expect((await getStudent(admin, students[0]!))?.current?.batch.code).toBe(
      "C1",
    )
    expect((await getBatch(admin, batchId))?.roster).toEqual([
      expect.objectContaining({ name: "Student 1", studentNo: "BO-0001" }),
    ])
    expect(
      await prisma.auditLog.findFirst({ where: { recordType: "enrolment" } }),
    ).toMatchObject({
      summary: "Enrolled BO-0001 Student 1 in C1",
    })
  })

  it("offers open batches with seats left", async () => {
    await enrolStudentFor(admin, { studentId: students[0], courseId, batchId })
    const choices = await enrolmentChoices(admin)
    expect(choices.courses).toEqual([
      expect.objectContaining({ name: "HNC Computing", level: 4, batches: 1 }),
    ])
    expect(choices.batches).toEqual([
      expect.objectContaining({
        code: "C1",
        seatsLeft: 1,
        start: "21 Sep 2090",
      }),
    ])
    expect(choices.students).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: "Student 1", current: "C1" }),
      ]),
    )
  })

  it("refuses a repeat, a full batch and a batch of another course", async () => {
    await enrolStudentFor(admin, { studentId: students[0], courseId, batchId })
    expect(
      await enrolStudentFor(admin, {
        studentId: students[0],
        courseId,
        batchId,
      }),
    ).toMatchObject({
      ok: false,
      fieldErrors: { batchId: ["The student is already in this batch."] },
    })

    await enrolStudentFor(admin, { studentId: students[1], courseId, batchId })
    expect(
      await enrolStudentFor(admin, {
        studentId: students[2],
        courseId,
        batchId,
      }),
    ).toMatchObject({
      ok: false,
      fieldErrors: { batchId: ["This batch is full."] },
    })

    expect(
      await enrolStudentFor(admin, {
        studentId: students[2],
        courseId: "other",
        batchId,
      }),
    ).toMatchObject({
      ok: false,
      fieldErrors: { batchId: ["This batch is for another course."] },
    })
    expect(await prisma.enrolment.count()).toBe(2)
  })

  it("reopens a cancelled enrolment instead of adding a second one", async () => {
    await enrolStudentFor(admin, { studentId: students[0], courseId, batchId })
    await prisma.enrolment.updateMany({ data: { status: "CANCELLED" } })
    expect(
      await enrolStudentFor(admin, {
        studentId: students[0],
        courseId,
        batchId,
      }),
    ).toMatchObject({ ok: true })
    expect(
      await prisma.enrolment.findMany({ select: { status: true } }),
    ).toEqual([{ status: "PENDING_PAYMENT" }])
  })

  it("lets the front desk enrol but not a trainer", async () => {
    const frontDesk = await buildContext({
      authUserId: await makeMember("front_desk"),
    })
    expect(
      await enrolStudentFor(frontDesk, {
        studentId: students[0],
        courseId,
        batchId,
      }),
    ).toMatchObject({ ok: true })
    const trainer = await buildContext({
      authUserId: await makeMember("trainer"),
    })
    expect(
      await enrolStudentFor(trainer, {
        studentId: students[1],
        courseId,
        batchId,
      }),
    ).toMatchObject({
      ok: false,
      error: "You don't have permission to do this.",
    })
  })
})
