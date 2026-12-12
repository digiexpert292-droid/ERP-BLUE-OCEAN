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
import {
  challanCandidates,
  issueChallanFor,
  listChallans,
  markChallanPaidFor,
  reconcileFor,
} from "./challans"
import { getInvoice } from "./invoices"
import { listPayments } from "./payments"
import { createFeePlanFor } from "./plans"

const today = campusToday()
const yy = today.slice(2, 4)

describe("bank challans and reconciliation", () => {
  let admin: Context
  let invoiceId: string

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
      capacity: 5,
      start: "2090-09-21",
      end: "2091-09-20",
    })
    if (!b.ok) throw new Error(b.error)
    // 55,000 over two instalments: 33,000 due 21 Sep 2090 and 22,000 due 21 Feb 2091.
    const plan = await createFeePlanFor(admin, {
      courseId: c.data.id,
      name: "HNC Computing · PKR",
      currency: "PKR",
      admission: 5000,
      tuition: 50000,
      exam: 0,
      scheduleId: "2",
      lateFee: 2000,
      graceDays: 7,
      active: true,
    })
    if (!plan.ok) throw new Error(plan.error)
    const s = await createStudentFor(admin, {
      name: "Ayesha Khan",
      fatherName: "Imran Khan",
      gender: "Female",
      dob: "2005-04-12",
      cnic: "34101-1234561-2",
      phone: "+92 300 1234567",
      email: "ayesha@example.com",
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
      courseId: c.data.id,
      batchId: b.data.id,
      feePlanId: plan.data.id,
      scheduleId: "2",
    })
    if (!e.ok) throw new Error(e.error)
    invoiceId = (await prisma.invoice.findFirstOrThrow()).id
  })

  const issue = () => issueChallanFor(admin, { invoiceId, instalmentSeq: 1 })

  it("issues one numbered challan per instalment and refuses a second", async () => {
    expect(await challanCandidates(admin)).toHaveLength(2)
    expect(await issue()).toMatchObject({
      ok: true,
      data: { number: `CH-${yy}-00001` },
    })
    expect(await issue()).toMatchObject({
      ok: false,
      error: "This instalment already has an unpaid challan.",
    })
    expect(await challanCandidates(admin)).toHaveLength(1)
    expect((await listChallans(admin))[0]).toMatchObject({
      number: `CH-${yy}-00001`,
      studentNo: "BO-0001",
      classLabel: "C1",
      period: "Admission & 1st instalment",
      amount: 33000,
      dueOn: "2090-09-21",
      validUntil: "2090-09-28",
      status: "Unpaid",
    })
  })

  it("marks a challan paid with a bank-transfer payment and receipt", async () => {
    const c = await issue()
    if (!c.ok) throw new Error(c.error)
    expect(
      await markChallanPaidFor(admin, {
        challanId: c.data.id,
        paidOn: today,
        bankRef: "HBL-55120",
      }),
    ).toMatchObject({ ok: true, data: { receipt: `RCP-${yy}-00001` } })
    expect(await getInvoice(admin, invoiceId)).toMatchObject({
      paid: 33000,
      balance: 22000,
    })
    expect((await listPayments(admin))[0]).toMatchObject({
      method: "Bank transfer",
      reference: "HBL-55120",
      amount: 33000,
    })
    expect((await listChallans(admin))[0]).toMatchObject({
      status: "Paid",
      bankRef: "HBL-55120",
    })
  })

  it("records nothing for a bank row with a different amount, and pays an exact match", async () => {
    const c = await issue()
    if (!c.ok) throw new Error(c.error)
    const differs = await reconcileFor(admin, {
      rows: [
        { date: today, reference: c.data.number, amount: 30000 },
        { date: today, reference: "UNKNOWN-1", amount: 500 },
      ],
    })
    expect(differs).toMatchObject({
      ok: true,
      data: {
        paid: 0,
        results: [
          { status: "Amount differs", challan: c.data.number, receipt: null },
          { status: "Unmatched", challan: null },
        ],
      },
    })
    expect(await prisma.payment.count()).toBe(0)

    const exact = await reconcileFor(admin, {
      rows: [
        {
          date: today,
          reference: ` ${c.data.number.toLowerCase()} `,
          amount: 33000,
        },
      ],
    })
    expect(exact).toMatchObject({
      ok: true,
      data: { paid: 1, results: [{ status: "Matched" }] },
    })
    expect(await getInvoice(admin, invoiceId)).toMatchObject({ paid: 33000 })
  })

  it("does not let the front desk issue challans", async () => {
    const desk = await buildContext({
      authUserId: await makeMember("front_desk"),
    })
    expect(
      await issueChallanFor(desk, { invoiceId, instalmentSeq: 1 }),
    ).toEqual({
      ok: false,
      error: "You don't have permission to do this.",
    })
  })
})
