import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { accountCodes } from "@/lib/accounting-rules"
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
import { recordPaymentFor } from "@/server/modules/fees/payments"
import { createFeePlanFor } from "@/server/modules/fees/plans"
import { createStudentFor } from "@/server/modules/students/students"
import { resetDb } from "@/test/db-reset"
import { makeMember } from "@/test/factories"
import { setUpStandardChartFor } from "./accounts"
import { recordExpenseFor } from "./expenses"
import { postVoucherFor } from "./journal"
import {
  balanceSheetFor,
  feeIncomeByProgramme,
  monthlyIncomeExpense,
  profitAndLossFor,
  trialBalanceFor,
} from "./statements"

const today = campusToday()
const month = today.slice(0, 7)

describe("financial statements", () => {
  let admin: Context
  let invoiceId: string

  beforeEach(async () => {
    await resetDb()
    await seed(prisma, "Seed@12345")
    admin = await buildContext({ authUserId: SEED_ACCOUNTS.superAdmin.id })
    await setUpStandardChartFor(admin)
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
    const plan = await createFeePlanFor(admin, {
      courseId: c.data.id,
      name: "HNC · PKR",
      currency: "PKR",
      admission: 0,
      tuition: 55000,
      exam: 0,
      scheduleId: "1",
      lateFee: 0,
      graceDays: 7,
      active: true,
    })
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
    if (!b.ok || !plan.ok || !s.ok) throw new Error("setup")
    const e = await enrolStudentFor(admin, {
      studentId: s.data.id,
      courseId: c.data.id,
      batchId: b.data.id,
      feePlanId: plan.data.id,
      scheduleId: "1",
    })
    if (!e.ok) throw new Error(e.error)
    invoiceId = (await prisma.invoice.findFirstOrThrow()).id

    // 55,000 fees by bank, a 5,000 refund, 12,000 of expenses, 100,000 capital.
    await recordPaymentFor(admin, {
      invoiceId,
      amount: 55000,
      method: "Bank transfer",
      reference: "HBL-1",
      paidOn: today,
    })
    const accounts = await buildContext({
      authUserId: await makeMember("accounts"),
    })
    const r = await requestRefundFor(accounts, {
      invoiceId,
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
    await recordExpenseFor(admin, {
      category: "Rent & utilities",
      description: "Electricity",
      amount: 12000,
      method: "Cash",
      spentOn: today,
    })
    await postVoucherFor(admin, {
      kind: "JV",
      date: today,
      narration: "Opening capital",
      lines: [
        { account: accountCodes.bank, debit: 100000, credit: 0 },
        { account: accountCodes.capital, debit: 0, credit: 100000 },
      ],
    })
  })

  it("keeps the trial balance even", async () => {
    const tb = await trialBalanceFor(admin, { asOf: today })
    expect(tb.totalDebit).toBe(tb.totalCredit)
    expect(tb.totalDebit).toBeGreaterThan(0)
  })

  it("shows fee income as receipts less refunds, and the month's figures", async () => {
    const pl = await profitAndLossFor(admin, { from: `${month}-01`, to: today })
    expect(pl).toMatchObject({
      totalIncome: 50000,
      totalExpenses: 12000,
      net: 38000,
    })
    expect(await monthlyIncomeExpense(admin, [month])).toEqual([
      expect.objectContaining({
        month,
        income: 50000,
        expenses: 12000,
        payroll: 0,
        net: 38000,
      }),
    ])
    expect(
      await feeIncomeByProgramme(admin, { from: `${month}-01`, to: today }),
    ).toEqual([{ label: "HNC", value: 55000 }])
  })

  it("balances the balance sheet with this year's profit included", async () => {
    const bs = await balanceSheetFor(admin, { asOf: today })
    expect(bs.currentProfit).toBe(38000)
    expect(bs.totalAssets).toBe(bs.totalLiabilitiesAndEquity)
    expect(bs.totalAssets).toBe(100000 + 50000 - 12000)
  })
})
