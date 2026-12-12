import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { accountCodes, financialYearFor } from "@/lib/accounting-rules"
import { addDays, campusToday } from "@/lib/time"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { resetDb } from "@/test/db-reset"
import {
  currentYear,
  listFinancialYears,
  setUpStandardChartFor,
} from "./accounts"
import { postVoucherFor } from "./journal"
import { profitAndLossFor, trialBalanceFor } from "./statements"
import { closeYearFor, listYearViews } from "./year-close"

// Last financial year: it has ended, so it can be closed.
const last = financialYearFor(
  addDays(financialYearFor(campusToday()).startsOn, -1),
)
const inLast = addDays(last.startsOn, 30)

describe("year close", () => {
  let admin: Context
  let lastYearId: string

  beforeEach(async () => {
    await resetDb()
    await seed(prisma, "Seed@12345")
    admin = await buildContext({ authUserId: SEED_ACCOUNTS.superAdmin.id })
    await setUpStandardChartFor(admin)
    lastYearId = (
      await prisma.financialYear.create({
        data: {
          tenantId: admin.tenantId,
          name: last.name,
          startsOn: new Date(last.startsOn),
          endsOn: new Date(last.endsOn),
        },
      })
    ).id
    // 100,000 fees by bank and 30,000 rent in cash: 70,000 profit.
    for (const v of [
      {
        kind: "BRV",
        date: inLast,
        narration: "Fees",
        lines: [
          { account: accountCodes.bank, debit: 100000, credit: 0 },
          { account: accountCodes.feeIncome, debit: 0, credit: 100000 },
        ],
      },
      {
        kind: "CPV",
        date: inLast,
        narration: "Rent",
        lines: [
          {
            account: accountCodes.expenseFor("Rent & utilities"),
            debit: 30000,
            credit: 0,
          },
          { account: accountCodes.cash, debit: 0, credit: 30000 },
        ],
      },
    ]) {
      const r = await postVoucherFor(admin, v)
      if (!r.ok) throw new Error(r.error)
    }
  })

  it("moves the year's profit to retained earnings and locks it", async () => {
    const view = (await listYearViews(admin)).find((y) => y.id === lastYearId)!
    expect(view.checklist?.every((i) => i.ok)).toBe(true)

    expect(await closeYearFor(admin, { yearId: lastYearId })).toMatchObject({
      ok: true,
      data: { profit: 70000 },
    })
    const pl = await profitAndLossFor(admin, {
      from: last.startsOn,
      to: last.endsOn,
    })
    expect(pl.net).toBe(70000) // the closing entry is left out of P&L
    const tb = await trialBalanceFor(admin, { asOf: last.endsOn })
    const row = (code: string) => tb.rows.find((r) => r.account.code === code)
    expect(row(accountCodes.feeIncome)).toBeUndefined()
    expect(row(accountCodes.retainedEarnings)).toMatchObject({ credit: 70000 })

    expect(
      await postVoucherFor(admin, {
        kind: "JV",
        date: inLast,
        narration: "Late correction",
        lines: [
          { account: accountCodes.bank, debit: 100, credit: 0 },
          { account: accountCodes.feeIncome, debit: 0, credit: 100 },
        ],
      }),
    ).toMatchObject({
      ok: false,
      error: expect.stringContaining("closed financial year"),
    })
    expect(await closeYearFor(admin, { yearId: lastYearId })).toMatchObject({
      ok: false,
      error: `${last.name} is already closed.`,
    })
    expect(
      (await listFinancialYears(admin)).find((y) => y.id === lastYearId)
        ?.closed,
    ).toBe(true)
  })

  it("refuses to close a year that has not ended", async () => {
    const open = await currentYear(admin)
    expect(await closeYearFor(admin, { yearId: open!.id })).toMatchObject({
      ok: false,
      error: expect.stringContaining("Close"),
    })
    await closeYearFor(admin, { yearId: lastYearId })
    expect(await closeYearFor(admin, { yearId: open!.id })).toMatchObject({
      ok: false,
      error: expect.stringContaining("The year has ended"),
    })
  })
})
