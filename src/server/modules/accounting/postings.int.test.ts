import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { accountCodes } from "@/lib/accounting-rules"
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
import {
  decideFor,
  markRefundPaidFor,
  requestRefundFor,
} from "@/server/modules/fees/adjustments"
import {
  recordPaymentFor,
  voidReceiptFor,
} from "@/server/modules/fees/payments"
import { createFeePlanFor } from "@/server/modules/fees/plans"
import { createStudentFor } from "@/server/modules/students/students"
import { resetDb } from "@/test/db-reset"
import { makeMember } from "@/test/factories"
import { listAccounts, setUpStandardChartFor } from "./accounts"
import { listEntries, reverseEntryFor } from "./journal"
import { postEarlierFor } from "./postings"

const today = campusToday()

describe("fee postings", () => {
  let admin: Context
  let courseId: string
  let intakeId: string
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
    courseId = c.data.id
    const i = await createIntakeFor(admin, {
      name: "Fall 2090",
      start: "2090-09-21",
      end: "2091-09-20",
      isOpen: true,
    })
    if (!i.ok) throw new Error(i.error)
    intakeId = i.data.id
  })

  /** A student enrolled on a one-payment plan in `currency`; returns the invoice id. */
  async function invoice(currency: "PKR" | "SAR", tuition: number) {
    n += 1
    const plan = await createFeePlanFor(admin, {
      courseId,
      name: `Plan ${n}`,
      currency,
      admission: 0,
      tuition,
      exam: 0,
      scheduleId: "1",
      lateFee: 0,
      graceDays: 7,
      active: true,
    })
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
    if (!plan.ok || !b.ok || !s.ok) throw new Error("setup")
    const e = await enrolStudentFor(admin, {
      studentId: s.data.id,
      courseId,
      batchId: b.data.id,
      feePlanId: plan.data.id,
      scheduleId: "1",
    })
    if (!e.ok) throw new Error(e.error)
    return (
      await prisma.invoice.findFirstOrThrow({ where: { studentId: s.data.id } })
    ).id
  }

  async function pay(
    invoiceId: string,
    amount: number,
    method = "Cash",
    reference = "",
  ) {
    const r = await recordPaymentFor(admin, {
      invoiceId,
      amount,
      method,
      reference,
      paidOn: today,
    })
    if (!r.ok) throw new Error(r.error)
    return r.data
  }

  const balance = async (code: string) =>
    (await listAccounts(admin)).find((a) => a.code === code)?.balance

  it("posts a cash receipt as a CRV and a bank transfer as a BRV", async () => {
    await setUpStandardChartFor(admin)
    const inv = await invoice("PKR", 55000)
    const cash = await pay(inv, 20000)
    await pay(inv, 10000, "Bank transfer", "HBL-1")
    const entries = await listEntries(admin)
    expect(
      entries.map((e) => [
        e.kind,
        e.source,
        e.lines.map((l) => [l.account, l.debit, l.credit]),
      ]),
    ).toEqual([
      [
        "CRV",
        "Fees",
        [
          [accountCodes.cash, 20000, 0],
          [accountCodes.feeIncome, 0, 20000],
        ],
      ],
      [
        "BRV",
        "Fees",
        [
          [accountCodes.bank, 10000, 0],
          [accountCodes.feeIncome, 0, 10000],
        ],
      ],
    ])
    expect(entries[0]?.narration).toContain(cash.receipt)
    expect(await balance(accountCodes.feeIncome)).toBe(30000)
  })

  it("posts a SAR receipt at its PKR value and reverses a voided receipt", async () => {
    await setUpStandardChartFor(admin)
    const inv = await invoice("SAR", 9000)
    const paid = await pay(inv, 1000)
    expect(await balance(accountCodes.cash)).toBe(1000 * fxToPkr.SAR)
    // By hand the receipt would stay paid with no income in the books.
    expect(
      await reverseEntryFor(admin, {
        entryId: (await listEntries(admin))[0]!.id,
        date: today,
        reason: "Wrong student",
      }),
    ).toMatchObject({ ok: false, error: expect.stringContaining("void it") })
    expect(
      (
        await voidReceiptFor(admin, {
          paymentId: paid.paymentId,
          reason: "Wrong student",
        })
      ).ok,
    ).toBe(true)
    const [original, reversal] = await listEntries(admin)
    expect(original?.reversedBy).toBe(reversal?.number)
    expect(await balance(accountCodes.cash)).toBe(0)
  })

  it("posts a paid refund as Dr Fee income, Cr Bank", async () => {
    await setUpStandardChartFor(admin)
    const inv = await invoice("PKR", 55000)
    await pay(inv, 55000, "Bank transfer", "HBL-2")
    const accounts = await buildContext({
      authUserId: await makeMember("accounts"),
    })
    const r = await requestRefundFor(accounts, {
      invoiceId: inv,
      amount: 5000,
      method: "Bank transfer",
      reason: "Exam fee not needed",
    })
    if (!r.ok) throw new Error(r.error)
    await decideFor(admin, { kind: "refund", id: r.data.id, approve: true })
    await markRefundPaidFor(admin, {
      refundId: r.data.id,
      method: "Bank transfer",
      paidOn: today,
    })
    expect(await balance(accountCodes.feeIncome)).toBe(50000)
    expect(await balance(accountCodes.bank)).toBe(50000)
    expect((await listEntries(admin)).at(-1)?.kind).toBe("BPV")
  })

  it("posts receipts taken before the chart existed once", async () => {
    const inv = await invoice("PKR", 55000)
    await pay(inv, 20000)
    const voided = await pay(inv, 5000)
    await voidReceiptFor(admin, {
      paymentId: voided.paymentId,
      reason: "Mistake",
    })
    await setUpStandardChartFor(admin)
    expect(await listEntries(admin)).toEqual([])

    expect(await postEarlierFor(admin)).toEqual({
      ok: true,
      data: { payments: 1, reversals: 0, refunds: 0, expenses: 0 },
    })
    expect(await postEarlierFor(admin)).toEqual({
      ok: true,
      data: { payments: 0, reversals: 0, refunds: 0, expenses: 0 },
    })
    expect(await balance(accountCodes.feeIncome)).toBe(20000)
  })
})
