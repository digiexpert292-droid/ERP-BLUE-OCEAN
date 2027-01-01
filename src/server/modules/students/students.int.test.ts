import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { formatMoney } from "@/lib/format"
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
import {
  addEnrolmentInvoiceFor,
  unbilledEnrolments,
  uninvoicedEnrolments,
} from "@/server/modules/enrolments/enrolments"
import { createFeePlanFor } from "@/server/modules/fees/plans"
import { resetDb } from "@/test/db-reset"
import { makeMember } from "@/test/factories"
import { createStudentFor, listStudents, openBatches } from "./students"

const student = {
  name: "Ayesha Khan",
  fatherName: "Imran Khan",
  gender: "Female",
  dob: "2005-04-12",
  cnic: "34101-1234567-2",
  phone: "+92 300 1234567",
  email: "Ayesha@example.com",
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
  feePlanId: "",
  notes: "",
}

describe("students", () => {
  let admin: Context

  beforeEach(async () => {
    await resetDb()
    await seed(prisma, "Seed@12345")
    admin = await buildContext({ authUserId: SEED_ACCOUNTS.superAdmin.id })
  })

  /** One course with one batch of `capacity` seats, ending far in the future. */
  async function addBatch(capacity = 25) {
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
      capacity,
      start: "2090-09-21",
      end: "2091-09-20",
    })
    if (!b.ok) throw new Error(b.error)
    return { courseId: c.data.id, batchId: b.data.id }
  }

  it("adds a student with the next ID, an audit row and no enrolment", async () => {
    const first = await createStudentFor(admin, student)
    const second = await createStudentFor(admin, {
      ...student,
      email: "sara@example.com",
      cnic: "34101-7654321-2",
      name: "Sara Ali",
    })
    expect(first).toMatchObject({ ok: true, data: { studentNo: "BO-0001" } })
    expect(second).toMatchObject({ ok: true, data: { studentNo: "BO-0002" } })

    expect(await listStudents(admin)).toEqual([
      expect.objectContaining({
        name: "Sara Ali",
        batch: "Not enrolled",
        status: "Not enrolled",
      }),
      expect.objectContaining({ name: "Ayesha Khan", studentNo: "BO-0001" }),
    ])
    const row = await prisma.student.findFirstOrThrow({
      where: { studentNo: "BO-0001" },
    })
    expect(row.email).toBe("ayesha@example.com")
    expect(
      await prisma.auditLog.findFirst({ where: { recordId: row.id } }),
    ).toMatchObject({
      summary: "Student added: BO-0001 Ayesha Khan",
    })
  })

  it("saves the guardian and enrols in the chosen batch", async () => {
    const { courseId, batchId } = await addBatch()
    const res = await createStudentFor(admin, {
      ...student,
      guardianName: "Imran Khan",
      guardianPhone: "+92 301 7654321",
      guardianEmail: "imran@example.com",
      parentPortal: true,
      courseId,
      batchId,
    })
    expect(res.ok).toBe(true)

    expect(await prisma.studentGuardian.findFirstOrThrow()).toMatchObject({
      relation: "Father",
      portalAccess: true,
    })
    const login = await prisma.user.findFirstOrThrow({
      where: { email: "imran@example.com" },
    })
    expect(login).toMatchObject({ status: "INVITED", authUserId: null })
    expect(await listStudents(admin)).toEqual([
      expect.objectContaining({
        programme: "HNC",
        batch: "C1",
        intake: "Fall 2090",
      }),
    ])
  })

  async function addPlan(courseId: string, name: string, tuition: number) {
    const plan = await createFeePlanFor(admin, {
      courseId,
      name,
      currency: "PKR",
      admission: 0,
      tuition,
      exam: 0,
      scheduleId: "1",
      lateFee: 0,
      graceDays: 7,
      active: true,
    })
    if (!plan.ok) throw new Error(plan.error)
    return plan.data.id
  }

  const invoiceOf = (email: string) =>
    prisma.invoice.findFirst({
      where: { student: { email } },
      select: { total: true, feePlan: { select: { name: true } } },
    })

  it("makes the fee invoice when enrolling from Add student", async () => {
    const { courseId, batchId } = await addBatch()
    await addPlan(courseId, "Standard", 100000)
    // The course's only plan is used when none is chosen (e.g. the CSV import).
    const res = await createStudentFor(admin, { ...student, courseId, batchId })
    expect(res.ok).toBe(true)
    expect(await invoiceOf("ayesha@example.com")).toMatchObject({
      feePlan: { name: "Standard" },
    })
    expect(Number((await invoiceOf("ayesha@example.com"))!.total)).toBe(100000)

    // With two plans the office must choose one.
    const scholarship = await addPlan(courseId, "Scholarship", 40000)
    const other = {
      ...student,
      email: "sara@example.com",
      cnic: "34101-7654321-2",
      courseId,
      batchId,
    }
    expect(await createStudentFor(admin, other)).toMatchObject({
      ok: false,
      fieldErrors: { feePlanId: ["Choose a fee plan for this course."] },
    })
    expect(
      await createStudentFor(admin, { ...other, feePlanId: scholarship }),
    ).toMatchObject({ ok: true })
    expect(Number((await invoiceOf("sara@example.com"))!.total)).toBe(40000)
  })

  it("adds the invoice an enrolment missed before its course had a plan", async () => {
    const { courseId, batchId } = await addBatch()
    const res = await createStudentFor(admin, { ...student, courseId, batchId })
    if (!res.ok) throw new Error(res.error)
    expect(await invoiceOf("ayesha@example.com")).toBeNull()
    expect(await uninvoicedEnrolments(admin, res.data.id)).toEqual([])
    // Finance lists them even before the course has a plan.
    expect(await unbilledEnrolments(admin)).toMatchObject([
      { student: { name: "Ayesha Khan" }, batch: "C1", plans: [] },
    ])

    const planId = await addPlan(courseId, "Standard", 100000)
    const [missing] = await uninvoicedEnrolments(admin, res.data.id)
    expect(missing).toMatchObject({
      batch: "C1",
      plans: [{ value: planId, label: `Standard · ${formatMoney(100000)}` }],
    })
    const made = await addEnrolmentInvoiceFor(admin, {
      enrolmentId: missing!.id,
      feePlanId: planId,
    })
    expect(made).toMatchObject({
      ok: true,
      data: { student: "BO-0001 Ayesha Khan" },
    })
    expect(await uninvoicedEnrolments(admin, res.data.id)).toEqual([])
    expect(await unbilledEnrolments(admin)).toEqual([])
    // A second try is refused: the enrolment has its invoice now.
    expect(
      await addEnrolmentInvoiceFor(admin, {
        enrolmentId: missing!.id,
        feePlanId: planId,
      }),
    ).toMatchObject({
      ok: false,
      error: "This enrolment already has an invoice.",
    })
  })

  it("refuses an email that a login or staff member already uses", async () => {
    await makeMember("front_desk")
    expect(
      await createStudentFor(admin, {
        ...student,
        email: "Front_Desk@test.local",
      }),
    ).toMatchObject({
      ok: false,
      fieldErrors: {
        email: [
          "This email is already used here (Front Desk login). Use another email.",
        ],
      },
    })
    expect(
      await createStudentFor(admin, {
        ...student,
        guardianName: "Imran Khan",
        guardianPhone: "+92 301 7654321",
        guardianEmail: student.email,
        parentPortal: true,
      }),
    ).toMatchObject({
      ok: false,
      fieldErrors: { guardianEmail: [expect.any(String)] },
    })
    expect(await prisma.student.count()).toBe(0)
  })

  it("refuses a repeated email or CNIC, a full batch, and a guardian without a phone", async () => {
    const { courseId, batchId } = await addBatch(1)
    await createStudentFor(admin, { ...student, courseId, batchId })

    expect(
      await createStudentFor(admin, { ...student, cnic: "34101-0000000-1" }),
    ).toMatchObject({
      ok: false,
      fieldErrors: { email: ["A student with this email already exists."] },
    })
    expect(
      await createStudentFor(admin, { ...student, email: "new@example.com" }),
    ).toMatchObject({
      ok: false,
      fieldErrors: {
        cnic: ["A student with this CNIC / passport already exists."],
      },
    })
    expect(
      await createStudentFor(admin, {
        ...student,
        email: "new@example.com",
        cnic: "34101-0000000-1",
        courseId,
        batchId,
      }),
    ).toMatchObject({
      ok: false,
      fieldErrors: { batchId: ["This batch is full."] },
    })
    expect(
      await createStudentFor(admin, {
        ...student,
        email: "new@example.com",
        cnic: "34101-0000000-1",
        guardianName: "Imran",
      }),
    ).toMatchObject({
      ok: false,
      fieldErrors: { guardianPhone: ["Enter the guardian's phone"] },
    })

    expect(await prisma.student.count()).toBe(1)
    expect(await openBatches(admin)).toEqual([])
  })

  it("lets the front desk add a student but not a trainer", async () => {
    const frontDesk = await buildContext({
      authUserId: await makeMember("front_desk"),
    })
    expect(await createStudentFor(frontDesk, student)).toMatchObject({
      ok: true,
    })

    const trainer = await buildContext({
      authUserId: await makeMember("trainer"),
    })
    expect(
      await createStudentFor(trainer, {
        ...student,
        email: "t@example.com",
        cnic: "AB1234567",
      }),
    ).toMatchObject({
      ok: false,
      error: "You don't have permission to do this.",
    })
  })
})
