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
import { decideFor, markRefundPaidFor, requestRefundFor } from "./adjustments"
import { getInvoice } from "./invoices"
import {
  getReceipt,
  listPayments,
  recordPaymentFor,
  voidReceiptFor,
} from "./payments"
import { createFeePlanFor } from "./plans"

const today = campusToday()
const yy = today.slice(2, 4)

describe("payments and receipts", () => {
  let admin: Context
  let invoiceId: string
  let enrolmentId: string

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
      capacity: 5,
      start: "2090-09-21",
      end: "2091-09-20",
    })
    if (!b.ok) throw new Error(b.error)
    // 55,000 over two instalments: 60 % / 40 % -> 33,000 and 22,000.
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
    enrolmentId = e.data.id
    invoiceId = (await prisma.invoice.findFirstOrThrow()).id
  })

  const pay = (amount: number, extra: Record<string, unknown> = {}) =>
    recordPaymentFor(admin, {
      invoiceId,
      amount,
      method: "Cash",
      reference: "",
      paidOn: today,
      ...extra,
    })

  /** The enrolled student's own status (Enrolled until the first payment). */
  const studentStatus = async () =>
    (
      await prisma.enrolment.findUniqueOrThrow({
        where: { id: enrolmentId },
        select: { student: { select: { status: true } } },
      })
    ).student.status

  it("pays the oldest instalment first, numbers the receipt and activates the enrolment and the student", async () => {
    const res = await pay(40000)
    expect(res).toMatchObject({
      ok: true,
      data: { receipt: `RCP-${yy}-00001` },
    })
    const inv = await getInvoice(admin, invoiceId)
    expect(inv).toMatchObject({
      paid: 40000,
      balance: 15000,
      status: "Partial",
    })
    expect(inv?.instalments.map((i) => [i.amount, i.paid, i.status])).toEqual([
      [33000, 33000, "Paid"],
      [22000, 7000, "Partial"],
    ])
    expect(
      (await prisma.enrolment.findUniqueOrThrow({ where: { id: enrolmentId } }))
        .status,
    ).toBe("ACTIVE")
    expect(await studentStatus()).toBe("ACTIVE")

    const receipt = await getReceipt(admin, res.ok ? res.data.paymentId : "")
    expect(receipt?.data).toMatchObject({
      receipt: `RCP-${yy}-00001`,
      studentId: "BO-0001",
      amount: 40000,
      balanceAfter: 15000,
      allocations: [
        { label: "Admission & 1st instalment", amount: 33000 },
        { label: "Instalment 2", amount: 7000 },
      ],
    })
    const second = await pay(5000, {
      method: "Bank transfer",
      reference: "TRX-1",
    })
    expect(second).toMatchObject({
      ok: true,
      data: { receipt: `RCP-${yy}-00002` },
    })
    expect((await listPayments(admin)).map((p) => p.receipt)).toEqual([
      `RCP-${yy}-00002`,
      `RCP-${yy}-00001`,
    ])
  })

  it("refuses more than the balance, a future date and a missing reference", async () => {
    expect(await pay(55001)).toMatchObject({
      ok: false,
      fieldErrors: { amount: ["More than the balance."] },
    })
    expect(await pay(1000, { paidOn: "2999-01-01" })).toMatchObject({
      ok: false,
    })
    expect(await pay(1000, { method: "Cheque" })).toMatchObject({
      ok: false,
      fieldErrors: {
        reference: ["Enter the cheque number or transaction ID."],
      },
    })
    expect(await prisma.payment.count()).toBe(0)
  })

  it("lets only one of two payments through when together they pass the balance", async () => {
    const results = await Promise.all([pay(30000), pay(30000)])
    expect(results.filter((r) => r.ok)).toHaveLength(1)
    expect(await getInvoice(admin, invoiceId)).toMatchObject({
      paid: 30000,
      balance: 25000,
    })
  })

  it("voiding a receipt puts the balance back", async () => {
    const res = await pay(40000)
    if (!res.ok) throw new Error(res.error)
    expect(
      await voidReceiptFor(admin, {
        paymentId: res.data.paymentId,
        reason: "Wrong student",
      }),
    ).toMatchObject({
      ok: true,
    })
    expect(await getInvoice(admin, invoiceId)).toMatchObject({
      paid: 0,
      balance: 55000,
      status: "Issued",
    })
    expect(
      (await prisma.enrolment.findUniqueOrThrow({ where: { id: enrolmentId } }))
        .status,
    ).toBe("PENDING_PAYMENT")
    expect(await studentStatus()).toBe("ENROLLED")
    expect((await listPayments(admin))[0]).toMatchObject({ voided: true })
    expect(
      await voidReceiptFor(admin, {
        paymentId: res.data.paymentId,
        reason: "Again",
      }),
    ).toMatchObject({
      ok: false,
      error: "This receipt is already voided.",
    })
  })

  it("lets accounts take payments but not the front desk", async () => {
    const accounts = await buildContext({
      authUserId: await makeMember("accounts"),
    })
    const ok = await recordPaymentFor(accounts, {
      invoiceId,
      amount: 1000,
      method: "Cash",
      reference: "",
      paidOn: today,
    })
    expect(ok.ok).toBe(true)
    const desk = await buildContext({
      authUserId: await makeMember("front_desk"),
    })
    expect(
      await recordPaymentFor(desk, {
        invoiceId,
        amount: 1000,
        method: "Cash",
        reference: "",
        paidOn: today,
      }),
    ).toEqual({ ok: false, error: "You don't have permission to do this." })
  })

  it("refuses voiding a receipt whose money was refunded, and never leaves a negative paid", async () => {
    const accounts = await buildContext({
      authUserId: await makeMember("accounts"),
    })
    const first = await pay(33000)
    const second = await pay(20000)
    if (!first.ok || !second.ok) throw new Error("not paid")
    const r = await requestRefundFor(accounts, {
      invoiceId,
      amount: 5000,
      method: "Bank transfer",
      reason: "Paid too much",
    })
    if (!r.ok) throw new Error(r.error)
    await decideFor(admin, { kind: "refund", id: r.data.id, approve: true })
    expect(
      (
        await markRefundPaidFor(admin, {
          refundId: r.data.id,
          method: "Bank transfer",
          paidOn: today,
        })
      ).ok,
    ).toBe(true)
    const voidIt = (paymentId: string) =>
      voidReceiptFor(admin, { paymentId, reason: "Wrong student" })
    // The second instalment holds 15,000 of the 20,000 now: the rest comes off the first.
    expect((await voidIt(second.data.paymentId)).ok).toBe(true)
    const inv = await getInvoice(admin, invoiceId)
    expect(inv).toMatchObject({ paid: 28000, refunded: 5000, balance: 27000 })
    expect(inv?.instalments.map((i) => i.paid)).toEqual([28000, 0])
    expect(await voidIt(first.data.paymentId)).toMatchObject({
      ok: false,
      error:
        "Money from this receipt was already refunded, so it can't be voided.",
    })
    expect(await getInvoice(admin, invoiceId)).toMatchObject({ paid: 28000 })
  })
})
