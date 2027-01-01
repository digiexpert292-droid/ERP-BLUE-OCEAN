import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { accountCodes, monthEnd } from "@/lib/accounting-rules"
import { addMonths } from "@/lib/finance-rules"
import { campusToday } from "@/lib/time"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { resetDb } from "@/test/db-reset"
import { setUpStandardChartFor } from "./accounts"
import { accountLedger } from "./books"
import {
  importStatementFor,
  postBankChargesFor,
  reconciliationFor,
} from "./bank"
import { postVoucherFor } from "./journal"

const month = addMonths(`${campusToday().slice(0, 7)}-01`, -1).slice(0, 7)
const day = (d: number) => `${month}-${String(d).padStart(2, "0")}`
const bank = accountCodes.bank

describe("bank reconciliation", () => {
  let admin: Context

  beforeEach(async () => {
    await resetDb()
    await seed(prisma, "Seed@12345")
    admin = await buildContext({ authUserId: SEED_ACCOUNTS.superAdmin.id })
    await setUpStandardChartFor(admin)
    // In the books: 60,000 fee received by bank on the 5th, 20,000 cheque paid on the 20th.
    for (const v of [
      {
        kind: "BRV",
        date: day(5),
        narration: "Fees banked",
        lines: [
          { account: bank, debit: 60000, credit: 0 },
          { account: accountCodes.feeIncome, debit: 0, credit: 60000 },
        ],
      },
      {
        kind: "BPV",
        date: day(20),
        narration: "Rent cheque",
        lines: [
          { account: "5300", debit: 20000, credit: 0 },
          { account: bank, debit: 0, credit: 20000 },
        ],
      },
    ]) {
      const r = await postVoucherFor(admin, v)
      if (!r.ok) throw new Error(r.error)
    }
  })

  // The bank cleared the fee on the 6th, not the cheque yet, and took 500 of charges.
  const statement = [
    { date: day(6), description: "CREDIT fees", amount: 60000 },
    { date: day(28), description: "SMS banking charges", amount: -500 },
  ]

  it("matches by amount within a few days and explains the difference", async () => {
    expect(
      await importStatementFor(admin, { accountCode: bank, rows: statement }),
    ).toEqual({
      ok: true,
      data: { added: 2, skipped: 0 },
    })
    const rec = await reconciliationFor(admin, bank, month)
    expect(rec.matches.map((m) => m.status)).toEqual([
      "Matched",
      "Unpresented",
      "Not in books",
    ])
    expect(rec.statementBalance).toBe(59500)
    const book = await accountLedger(admin, bank, {
      from: day(1),
      to: monthEnd(month),
    })
    expect(rec.summary).toMatchObject({
      unpresented: 20000,
      chargesNotInBooks: 500,
    })
    expect(rec.summary.bookBalance).toBe(book.closing)
  })

  it("skips rows already imported", async () => {
    await importStatementFor(admin, { accountCode: bank, rows: statement })
    expect(
      await importStatementFor(admin, { accountCode: bank, rows: statement }),
    ).toEqual({
      ok: true,
      data: { added: 0, skipped: 2 },
    })
  })

  it("keeps two equal rows of one day, and skips them the second time", async () => {
    const fee = { date: day(3), description: "SMS FEE", amount: -25 }
    const load = (rows: unknown[]) =>
      importStatementFor(admin, { accountCode: bank, rows })
    expect(await load([fee, fee])).toMatchObject({
      data: { added: 2, skipped: 0 },
    })
    expect(await load([fee, fee])).toMatchObject({
      data: { added: 0, skipped: 2 },
    })
    expect(await load([fee, fee, fee])).toMatchObject({
      data: { added: 1, skipped: 2 },
    })
  })

  it("posts the bank's charges once", async () => {
    await importStatementFor(admin, { accountCode: bank, rows: statement })
    expect(
      await postBankChargesFor(admin, { accountCode: bank, month }),
    ).toMatchObject({
      ok: true,
      data: { amount: 500 },
    })
    const rec = await reconciliationFor(admin, bank, month)
    expect(rec.matches.filter((m) => m.status === "Not in books")).toHaveLength(
      0,
    )
    expect(
      await postBankChargesFor(admin, { accountCode: bank, month }),
    ).toMatchObject({
      ok: false,
      error: "There are no bank charges left to post for this month.",
    })
  })

  it("refuses a non-bank account", async () => {
    expect(
      await importStatementFor(admin, {
        accountCode: accountCodes.cash,
        rows: statement,
      }),
    ).toMatchObject({ ok: false, error: "Choose a bank account." })
  })
})
