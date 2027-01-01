import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { accountCodes } from "@/lib/accounting-rules"
import { campusToday } from "@/lib/time"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { resetDb } from "@/test/db-reset"
import { makeMember } from "@/test/factories"
import { listAccounts, setUpStandardChartFor } from "./accounts"
import {
  listExpenses,
  recordExpenseFor,
  spentInMonth,
  voidExpenseFor,
} from "./expenses"
import { listEntries, postVoucherFor } from "./journal"
import { booksGap, postEarlierFor } from "./postings"

const today = campusToday()
const yy = today.slice(2, 4)

const rent = (extra: Record<string, unknown> = {}) => ({
  category: "Rent & utilities",
  description: "Electricity bill",
  vendor: "GEPCO",
  amount: 45000,
  method: "Bank transfer",
  spentOn: today,
  ...extra,
})

describe("expenses", () => {
  let admin: Context

  beforeEach(async () => {
    await resetDb()
    await seed(prisma, "Seed@12345")
    admin = await buildContext({ authUserId: SEED_ACCOUNTS.superAdmin.id })
  })

  const balance = async (code: string) =>
    (await listAccounts(admin)).find((a) => a.code === code)?.balance

  it("numbers an expense and posts Dr its category account, Cr Bank or Cash", async () => {
    await setUpStandardChartFor(admin)
    expect(await recordExpenseFor(admin, rent())).toMatchObject({
      ok: true,
      data: { number: `EXP-${yy}-00001`, posted: true },
    })
    const stationery = rent({
      category: "Office & stationery",
      amount: 3000,
      method: "Cash",
    })
    const noCash = await recordExpenseFor(admin, stationery)
    expect(!noCash.ok && noCash.error).toContain("Not enough cash")
    await postVoucherFor(admin, {
      kind: "CRV",
      date: today,
      narration: "Opening cash",
      lines: [
        { account: accountCodes.cash, debit: 3000, credit: 0 },
        { account: accountCodes.capital, debit: 0, credit: 3000 },
      ],
    })
    expect(await recordExpenseFor(admin, stationery)).toMatchObject({
      ok: true,
    })
    const [first, second] = (await listEntries(admin)).filter(
      (e) => e.source === "Expenses",
    )
    expect(first?.kind).toBe("BPV")
    expect(first?.lines.map((l) => [l.account, l.debit, l.credit])).toEqual([
      [accountCodes.expenseFor("Rent & utilities"), 45000, 0],
      [accountCodes.bank, 0, 45000],
    ])
    expect(second?.kind).toBe("CPV")
    expect(await balance(accountCodes.cash)).toBe(0)
    expect(await spentInMonth(admin, today.slice(0, 7))).toBe(48000)
  })

  it("refuses a future date", async () => {
    await setUpStandardChartFor(admin)
    expect(
      await recordExpenseFor(admin, rent({ spentOn: "2999-01-01" })),
    ).toMatchObject({
      ok: false,
      fieldErrors: { spentOn: ["The date paid cannot be in the future."] },
    })
  })

  it("voiding reverses the posting and drops it from the month", async () => {
    await setUpStandardChartFor(admin)
    const e = await recordExpenseFor(admin, rent())
    if (!e.ok) throw new Error(e.error)
    expect(
      await voidExpenseFor(admin, {
        expenseId: e.data.id,
        reason: "Entered twice",
      }),
    ).toMatchObject({
      ok: true,
    })
    expect(await balance(accountCodes.bank)).toBe(0)
    expect(await spentInMonth(admin, today.slice(0, 7))).toBe(0)
    expect((await listExpenses(admin))[0]).toMatchObject({ voided: true })
    expect(
      await voidExpenseFor(admin, { expenseId: e.data.id, reason: "Again" }),
    ).toMatchObject({
      ok: false,
      error: "This expense is already voided.",
    })
  })

  it("records without a chart and posts later, once", async () => {
    const e = await recordExpenseFor(admin, rent())
    expect(e).toMatchObject({ ok: true, data: { posted: false } })
    expect(await booksGap(admin)).toMatchObject({ chart: false, expenses: 1 })
    await setUpStandardChartFor(admin)
    expect(await booksGap(admin)).toMatchObject({ chart: true, expenses: 1 })
    expect(await postEarlierFor(admin)).toMatchObject({
      ok: true,
      data: { expenses: 1 },
    })
    expect(await booksGap(admin)).toMatchObject({ expenses: 0 })
    expect(await postEarlierFor(admin)).toMatchObject({
      ok: true,
      data: { expenses: 0 },
    })
    expect((await listExpenses(admin))[0]).toMatchObject({ posted: true })
  })

  it("lets HR see expenses but not record them", async () => {
    const hr = await buildContext({ authUserId: await makeMember("hr") })
    expect(await listExpenses(hr)).toEqual([])
    expect(await recordExpenseFor(hr, rent())).toEqual({
      ok: false,
      error: "You don't have permission to do this.",
    })
  })

  it("counts vendor bills and paid payroll in the month's spending", async () => {
    await recordExpenseFor(admin, rent())
    const { tenantId } = admin
    const user = await prisma.user.findFirstOrThrow({ where: { tenantId } })
    const vendor = await prisma.vendor.create({
      data: { tenantId, name: "Paper House", payableAccount: "2100" },
    })
    await prisma.bill.create({
      data: {
        tenantId,
        vendorId: vendor.id,
        number: "PH-1",
        date: new Date(today),
        due: new Date(today),
        lines: [],
        total: 7000,
      },
    })
    const run = await prisma.payrollRun.create({
      data: {
        tenantId,
        month: new Date(`${today.slice(0, 7)}-01`),
        status: "APPROVED",
        payslips: {
          create: {
            tenantId,
            number: "PS-1",
            userId: user.id,
            payBasis: "MONTHLY",
            basic: 50000,
            adjustments: [],
            tax: 2000,
            gross: 50000,
            net: 48000,
          },
        },
      },
    })
    const month = today.slice(0, 7)
    expect(await spentInMonth(admin, month)).toBe(52000)
    await prisma.payrollRun.update({
      where: { id: run.id },
      data: { status: "PAID", paidOn: new Date(today) },
    })
    expect(await spentInMonth(admin, month)).toBe(102000)
  })
})
