import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { addDays, campusToday } from "@/lib/time"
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
import { chargeLateFeesFor, listDefaulters, listDues } from "./dues"
import { getInvoice } from "./invoices"
import { createFeePlanFor } from "./plans"

const today = campusToday()

describe("dues, late fees and defaulters", () => {
  let admin: Context
  let courseId: string
  let intakeId: string
  let planId: string
  let n = 0

  beforeEach(async () => {
    n = 0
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
      name: "Current intake",
      start: addDays(today, -90),
      end: addDays(today, 300),
      isOpen: true,
    })
    if (!i.ok) throw new Error(i.error)
    intakeId = i.data.id
    // Full fee due on the batch start; late fee 2,000 after 7 grace days.
    const plan = await createFeePlanFor(admin, {
      courseId,
      name: "HNC Computing · PKR",
      currency: "PKR",
      admission: 0,
      tuition: 50000,
      exam: 0,
      scheduleId: "1",
      lateFee: 2000,
      graceDays: 7,
      active: true,
    })
    if (!plan.ok) throw new Error(plan.error)
    planId = plan.data.id
  })

  /** A student enrolled in a batch that started `daysAgo` days ago. */
  async function studentDue(daysAgo: number) {
    n += 1
    const b = await createBatchFor(admin, {
      code: `C${n}`,
      courseId,
      intakeId,
      roomId: "",
      mode: "Full-time",
      capacity: 5,
      start: addDays(today, -daysAgo),
      end: addDays(today, 200),
    })
    if (!b.ok) throw new Error(b.error)
    const s = await createStudentFor(admin, {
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
    if (!s.ok) throw new Error(s.error)
    const e = await enrolStudentFor(admin, {
      studentId: s.data.id,
      courseId,
      batchId: b.data.id,
      feePlanId: planId,
      scheduleId: "1",
    })
    if (!e.ok) throw new Error(e.error)
    const invoice = await prisma.invoice.findFirstOrThrow({
      where: { studentId: s.data.id },
    })
    // Enrolling today counts from today; move the fee back to the batch
    // start, as if the student had enrolled on that day.
    await prisma.instalment.updateMany({
      where: { invoiceId: invoice.id },
      data: { dueOn: new Date(`${addDays(today, -daysAgo)}T00:00:00Z`) },
    })
    return invoice.id
  }

  it("shows an instalment 8 days past due with 7 grace days as Overdue with its late fee", async () => {
    await studentDue(8)
    await studentDue(7)
    const dues = await listDues(admin)
    expect(
      dues.map((d) => [d.daysOverdue, d.status, d.lateFeeDue, d.outstanding]),
    ).toEqual([
      [8, "Overdue", 2000, 50000],
      [7, "Due", 0, 50000],
    ])
    expect(await listDues(admin, { status: "Overdue" })).toHaveLength(1)
  })

  it("charges each late fee only once", async () => {
    const invoiceId = await studentDue(10)
    expect(await chargeLateFeesFor(admin)).toEqual({
      ok: true,
      data: { charged: 1, amount: 2000 },
    })
    expect(await chargeLateFeesFor(admin)).toEqual({
      ok: true,
      data: { charged: 0, amount: 0 },
    })
    expect(await getInvoice(admin, invoiceId)).toMatchObject({
      lateFees: 2000,
      total: 52000,
      status: "Overdue",
    })
    const [due] = await listDues(admin)
    expect(due).toMatchObject({
      outstanding: 52000,
      lateFee: 2000,
      lateFeeDue: 0,
    })
    const audit = await prisma.auditLog.findMany({
      where: { recordType: "late_fee" },
      select: { summary: true },
    })
    expect(audit.map((a) => a.summary).sort()).toEqual([
      "Late fees charged on 0 instalments (0 in all)",
      "Late fees charged on 1 instalment (2000 in all)",
    ])
  })

  it("counts 31 days overdue as a defaulter but not 29", async () => {
    await studentDue(31)
    await studentDue(29)
    expect((await listDefaulters(admin)).map((d) => d.daysOverdue)).toEqual([
      31,
    ])
  })

  it("lets only full fee access charge late fees", async () => {
    const desk = await buildContext({
      authUserId: await makeMember("front_desk"),
    })
    expect(await chargeLateFeesFor(desk)).toEqual({
      ok: false,
      error: "You don't have permission to do this.",
    })
  })
})
