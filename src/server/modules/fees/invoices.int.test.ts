import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { campusToday } from "@/lib/time"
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
import { enrolStudentFor } from "@/server/modules/enrolments/enrolments"
import { createStudentFor } from "@/server/modules/students/students"
import { resetDb } from "@/test/db-reset"
import { makeMember } from "@/test/factories"
import { cancelInvoiceFor, getInvoice, listInvoices } from "./invoices"
import { createFeePlanFor } from "./plans"

const student = (n: number) => ({
  name: `Student ${n}`,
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
  courseId: "",
  batchId: "",
  notes: "",
})

const year = campusToday().slice(0, 4)

describe("invoices from enrolments", () => {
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
      capacity: 5,
      start: "2090-09-21",
      end: "2091-09-20",
    })
    if (!b.ok) throw new Error(b.error)
    batchId = b.data.id
    students = []
    for (const n of [1, 2]) {
      const s = await createStudentFor(admin, student(n))
      if (!s.ok) throw new Error(s.error)
      students.push(s.data.id)
    }
  })

  async function plan(extra: Record<string, unknown> = {}) {
    const res = await createFeePlanFor(admin, {
      courseId,
      name: "HNC Computing · PKR",
      currency: "PKR",
      admission: 26000,
      tuition: 300000,
      exam: 20000,
      scheduleId: "4",
      lateFee: 2000,
      graceDays: 7,
      active: true,
      ...extra,
    })
    if (!res.ok) throw new Error(res.error)
    return res.data.id
  }

  async function enrol(
    studentId: string,
    feePlanId: string,
    scheduleId: string,
  ) {
    const res = await enrolStudentFor(admin, {
      studentId,
      courseId,
      batchId,
      feePlanId,
      scheduleId,
    })
    if (!res.ok) throw new Error(res.error)
    return res.data
  }

  it("makes a numbered invoice with instalments from the batch start", async () => {
    const feePlanId = await plan()
    const e = await enrol(students[0]!, feePlanId, "4")
    expect(e.invoice).toBe(`INV-${year}-0001`)

    const [row] = await listInvoices(admin)
    expect(row).toMatchObject({
      number: `INV-${year}-0001`,
      studentNo: "BO-0001",
      batch: "C1",
      course: "HNC Computing",
      currency: "PKR",
      total: 346000,
      paid: 0,
      balance: 346000,
      nextDue: "2090-09-21",
      status: "Issued",
    })
    const inv = await getInvoice(admin, row!.id)
    expect(inv?.lines).toEqual([
      { label: "Admission", amount: 26000 },
      { label: "Tuition", amount: 300000 },
      { label: "Exam & registration", amount: 20000 },
    ])
    // 30/25/25/20 %, rounded to 1,000; the rounding lands on the last one.
    expect(inv?.instalments.map((i) => [i.dueOn, i.amount, i.status])).toEqual([
      ["2090-09-21", 104000, "Due"],
      ["2090-12-21", 87000, "Due"],
      ["2091-03-21", 87000, "Due"],
      ["2091-06-21", 68000, "Due"],
    ])
    const audit = await prisma.auditLog.findFirstOrThrow({
      where: { recordType: "enrolment" },
    })
    expect(audit.summary).toBe(
      `Enrolled BO-0001 Student 1 in C1 (invoice INV-${year}-0001)`,
    )
  })

  it("keeps a SAR plan in SAR and numbers the next invoice", async () => {
    await plan()
    const sar = await plan({
      name: "HNC Computing · SAR",
      currency: "SAR",
      admission: 0,
      tuition: 9000,
      exam: 0,
      scheduleId: "2",
    })
    await enrol(students[0]!, sar, "2")
    const pkr = (
      await prisma.feePlan.findFirstOrThrow({ where: { currency: "PKR" } })
    ).id
    await enrol(students[1]!, pkr, "1")
    const rows = await listInvoices(admin)
    expect(rows.map((r) => [r.number, r.currency, r.total])).toEqual([
      [`INV-${year}-0002`, "PKR", 346000],
      [`INV-${year}-0001`, "SAR", 9000],
    ])
    const inv = await getInvoice(admin, rows[1]!.id)
    expect(inv?.instalments.map((i) => i.amount)).toEqual([5400, 3600])
  })

  it("asks for a fee plan when the course has one, and saves nothing", async () => {
    await plan()
    const res = await enrolStudentFor(admin, {
      studentId: students[0],
      courseId,
      batchId,
    })
    expect(res).toMatchObject({
      ok: false,
      fieldErrors: { feePlanId: ["Choose a fee plan for this course."] },
    })
    expect(await prisma.enrolment.count()).toBe(0)
  })

  it("cancels an unpaid invoice but refuses one with money paid", async () => {
    const feePlanId = await plan()
    await enrol(students[0]!, feePlanId, "4")
    await enrol(students[1]!, feePlanId, "4")
    const [second, first] = await listInvoices(admin)

    const ok = await cancelInvoiceFor(admin, {
      invoiceId: first!.id,
      reason: "Enrolled by mistake",
    })
    expect(ok.ok).toBe(true)
    expect(await getInvoice(admin, first!.id)).toMatchObject({
      status: "Cancelled",
      balance: 0,
    })

    await prisma.invoice.update({
      where: { id: second!.id },
      data: { paid: 104000 },
    })
    expect(
      await cancelInvoiceFor(admin, { invoiceId: second!.id, reason: "Left" }),
    ).toMatchObject({
      ok: false,
      error: expect.stringContaining("cannot be cancelled"),
    })
  })

  it("does not let a trainer see or cancel invoices", async () => {
    const feePlanId = await plan()
    await enrol(students[0]!, feePlanId, "4")
    const [row] = await listInvoices(admin)
    const trainer = await buildContext({
      authUserId: await makeMember("trainer"),
    })
    expect(
      await cancelInvoiceFor(trainer, {
        invoiceId: row!.id,
        reason: "Not mine",
      }),
    ).toEqual({
      ok: false,
      error: "You don't have permission to do this.",
    })
    await expect(listInvoices(trainer)).rejects.toThrow()
  })
})
