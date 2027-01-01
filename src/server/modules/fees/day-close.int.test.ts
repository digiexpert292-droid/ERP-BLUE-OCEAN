import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { addDays, campusToday, formatDate } from "@/lib/time"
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
import { setUpStandardChartFor } from "@/server/modules/accounting/accounts"
import { closeDayFor, dayCloseSummary, listDayCloses } from "./day-close"
import { recordPaymentFor, voidReceiptFor } from "./payments"
import { createFeePlanFor } from "./plans"

const today = campusToday()

describe("cashier day close", () => {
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

  const pay = async (amount: number, method: string, reference = "") => {
    const r = await recordPaymentFor(admin, {
      invoiceId,
      amount,
      method,
      reference,
      paidOn: today,
    })
    if (!r.ok) throw new Error(r.error)
  }

  it("adds up the day's receipts by method", async () => {
    await pay(20000, "Cash")
    await pay(5000, "Cash")
    await pay(10000, "Bank transfer", "HBL-1")
    const day = await dayCloseSummary(admin, today)
    expect(day.payments).toHaveLength(3)
    expect(day.totals).toEqual({
      byMethod: { Cash: 25000, "Bank transfer": 10000 },
      total: 35000,
      expectedCash: 25000,
      receipts: 3,
      cashRefunds: 0,
    })
    expect(day.closed).toBeNull()
  })

  it("stores counted minus recorded cash and needs a note for a difference", async () => {
    await pay(25000, "Cash")
    expect(
      await closeDayFor(admin, { date: today, countedCash: 24500 }),
    ).toMatchObject({
      ok: false,
      fieldErrors: { note: ["Explain the difference before closing."] },
    })
    expect(
      await closeDayFor(admin, {
        date: today,
        countedCash: 24500,
        note: "Gave 500 change twice",
      }),
    ).toMatchObject({ ok: true, data: { total: 25000, variance: -500 } })
    expect((await dayCloseSummary(admin, today)).closed).toMatchObject({
      countedCash: 24500,
      variance: -500,
    })
    expect(await listDayCloses(admin)).toEqual([
      expect.objectContaining({
        date: today,
        total: 25000,
        countedCash: 24500,
        variance: -500,
      }),
    ])
  })

  it("takes a cash refund off the expected cash of whoever paid it", async () => {
    const accounts = await buildContext({
      authUserId: await makeMember("accounts"),
    })
    const refund = async (amount: number, method: string) => {
      const r = await requestRefundFor(accounts, {
        invoiceId,
        amount,
        method,
        reason: "Left the course early",
      })
      if (!r.ok) throw new Error(r.error)
      const d = await decideFor(admin, {
        kind: "refund",
        id: r.data.id,
        approve: true,
      })
      if (!d.ok) throw new Error(d.error)
      const p = await markRefundPaidFor(accounts, {
        refundId: r.data.id,
        method,
        paidOn: today,
      })
      if (!p.ok) throw new Error(p.error)
    }
    const paid = await recordPaymentFor(accounts, {
      invoiceId,
      amount: 20000,
      method: "Cash",
      reference: "",
      paidOn: today,
    })
    if (!paid.ok) throw new Error(paid.error)
    await refund(5000, "Cash")
    await refund(2000, "Bank transfer")

    const day = await dayCloseSummary(accounts, today)
    expect(day.refunds).toEqual([
      expect.objectContaining({ student: "Ayesha Khan", amount: 5000 }),
    ])
    expect(day.totals).toMatchObject({
      total: 20000,
      cashRefunds: 5000,
      expectedCash: 15000,
    })
    // The admin only approved it: their own drawer is untouched.
    expect((await dayCloseSummary(admin, today)).totals.expectedCash).toBe(0)
    expect(
      await closeDayFor(accounts, { date: today, countedCash: 15000 }),
    ).toMatchObject({ ok: true, data: { total: 20000, variance: 0 } })
  })

  it("refuses closing the same day twice, and the front desk", async () => {
    await pay(25000, "Cash")
    expect(
      (await closeDayFor(admin, { date: today, countedCash: 25000 })).ok,
    ).toBe(true)
    expect(
      await closeDayFor(admin, { date: today, countedCash: 25000 }),
    ).toMatchObject({
      ok: false,
      error: "You have already closed this day.",
    })
    const desk = await buildContext({
      authUserId: await makeMember("front_desk"),
    })
    expect(await closeDayFor(desk, { date: today, countedCash: 0 })).toEqual({
      ok: false,
      error: "You don't have permission to do this.",
    })
  })

  it("sends cash to the next day once the cashier has closed today", async () => {
    await setUpStandardChartFor(admin)
    const tomorrow = addDays(today, 1)
    const take = (ctx: Context, extra: Record<string, unknown> = {}) =>
      recordPaymentFor(ctx, {
        invoiceId,
        amount: 1000,
        method: "Cash",
        reference: "",
        paidOn: today,
        ...extra,
      })
    // Before the close: today only.
    expect(await take(admin, { paidOn: tomorrow })).toMatchObject({
      ok: false,
      fieldErrors: { paidOn: ["The date received cannot be in the future."] },
    })
    expect((await take(admin, { amount: 6000 })).ok).toBe(true)
    expect(
      (await closeDayFor(admin, { date: today, countedCash: 6000 })).ok,
    ).toBe(true)

    const refused = `You already closed ${formatDate(today)}. Use ${formatDate(tomorrow)} for this cash.`
    expect(await take(admin)).toMatchObject({
      ok: false,
      fieldErrors: { paidOn: [refused] },
    })
    const next = await take(admin, { paidOn: tomorrow })
    if (!next.ok) throw new Error(next.error)
    expect((await take(admin, { paidOn: addDays(today, 2) })).ok).toBe(false)
    // Other methods, and a cashier who has not closed, still use today.
    const bank = { method: "Bank transfer", reference: "HBL-1" }
    expect((await take(admin, bank)).ok).toBe(true)
    expect((await take(admin, { ...bank, paidOn: tomorrow })).ok).toBe(false)
    const accounts = await buildContext({
      authUserId: await makeMember("accounts"),
    })
    expect((await take(accounts)).ok).toBe(true)
    // The closed day still counts what it counted.
    expect((await dayCloseSummary(admin, today)).totals.expectedCash).toBe(6000)

    // A cash refund follows the same rule.
    const r = await requestRefundFor(accounts, {
      invoiceId,
      amount: 500,
      method: "Cash",
      reason: "Charged too much",
    })
    if (!r.ok) throw new Error(r.error)
    await decideFor(admin, { kind: "refund", id: r.data.id, approve: true })
    const payOut = (paidOn: string) =>
      markRefundPaidFor(admin, { refundId: r.data.id, method: "Cash", paidOn })
    expect(await payOut(today)).toMatchObject({
      ok: false,
      fieldErrors: { paidOn: [refused] },
    })
    expect((await payOut(tomorrow)).ok).toBe(true)

    // A receipt dated tomorrow can still be voided today.
    expect(
      (
        await voidReceiptFor(admin, {
          paymentId: next.data.paymentId,
          reason: "Wrong student",
        })
      ).ok,
    ).toBe(true)
  })
})
