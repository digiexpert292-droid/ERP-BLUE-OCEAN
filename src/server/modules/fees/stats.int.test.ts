import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { fxToPkr } from "@/lib/finance-rules"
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
import { cancelInvoiceFor } from "./invoices"
import { recordPaymentFor } from "./payments"
import { createFeePlanFor } from "./plans"
import {
  feeSummaries,
  financeOverview,
  ownStudentFees,
  studentFees,
} from "./stats"

const today = campusToday()

describe("fee numbers", () => {
  let admin: Context
  let courseId: string
  let intakeId: string
  let pkrPlan: string
  let sarPlan: string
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
      name: "Fall 2090",
      start: "2090-09-21",
      end: "2091-09-20",
      isOpen: true,
    })
    if (!i.ok) throw new Error(i.error)
    intakeId = i.data.id
    const plan = (currency: string, tuition: number) =>
      createFeePlanFor(admin, {
        courseId,
        name: `HNC Computing · ${currency}`,
        currency,
        admission: 0,
        tuition,
        exam: 0,
        scheduleId: "1",
        lateFee: 0,
        graceDays: 7,
        active: true,
      })
    const a = await plan("PKR", 55000)
    const b = await plan("SAR", 9000)
    if (!a.ok || !b.ok) throw new Error("plan")
    pkrPlan = a.data.id
    sarPlan = b.data.id
  })

  async function student() {
    n += 1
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
    return s.data.id
  }

  async function enrol(studentId: string, feePlanId: string) {
    n += 1
    const b = await createBatchFor(admin, {
      code: `C${n}`,
      courseId,
      intakeId,
      roomId: "",
      mode: "Full-time",
      capacity: 5,
      start: "2090-09-21",
      end: "2091-09-20",
    })
    if (!b.ok) throw new Error(b.error)
    const e = await enrolStudentFor(admin, {
      studentId,
      courseId,
      batchId: b.data.id,
      feePlanId,
      scheduleId: "1",
    })
    if (!e.ok) throw new Error(e.error)
    return (
      await prisma.invoice.findFirstOrThrow({
        where: { enrolmentId: e.data.id },
      })
    ).id
  }

  it("works out the balance as total less paid over invoices that are not cancelled", async () => {
    const s = await student()
    const kept = await enrol(s, pkrPlan)
    const dropped = await enrol(s, pkrPlan)
    expect(
      (
        await cancelInvoiceFor(admin, {
          invoiceId: dropped,
          reason: "Wrong batch",
        })
      ).ok,
    ).toBe(true)
    const paid = await recordPaymentFor(admin, {
      invoiceId: kept,
      amount: 20000,
      method: "Cash",
      reference: "",
      paidOn: today,
    })
    if (!paid.ok) throw new Error(paid.error)

    const fees = await studentFees(admin, s)
    expect(fees).toMatchObject({
      currency: "PKR",
      total: 55000,
      paid: 20000,
      balance: 35000,
      status: "Partial",
      nextDue: { amount: 35000, dueOn: "2090-09-21" },
    })
    expect(fees.receipts).toEqual([
      expect.objectContaining({
        amount: 20000,
        data: expect.objectContaining({ balanceAfter: 35000 }),
      }),
    ])
    expect((await feeSummaries(admin, [s])).get(s)).toEqual({
      status: "Partial",
      balance: 35000,
      currency: "PKR",
    })
  })

  it("counts a SAR invoice in PKR at the fixed rate", async () => {
    await enrol(await student(), pkrPlan)
    await enrol(await student(), sarPlan)
    const overview = await financeOverview(admin, today.slice(0, 7))
    expect(overview.outstanding).toBe(55000 + 9000 * fxToPkr.SAR)
    expect(overview.collected).toBe(0)
  })

  it("shows a parent only their linked children's fees", async () => {
    const mine = await student()
    const other = await student()
    await enrol(mine, pkrPlan)
    await enrol(other, pkrPlan)
    const parent = await buildContext({
      authUserId: await makeMember("parent"),
    })
    const g = await prisma.guardian.create({
      data: {
        tenantId: admin.tenantId,
        name: "Imran Khan",
        phone: "+92 300 7654321",
        userId: parent.viewer!.membershipId,
      },
    })
    await prisma.studentGuardian.create({
      data: {
        tenantId: admin.tenantId,
        studentId: mine,
        guardianId: g.id,
        relation: "Father",
        portalAccess: true,
      },
    })

    expect((await ownStudentFees(parent)).map((f) => f.studentId)).toEqual([
      mine,
    ])
    await expect(studentFees(parent, other)).rejects.toThrow()
    await expect(feeSummaries(parent)).rejects.toThrow()
  })
})
