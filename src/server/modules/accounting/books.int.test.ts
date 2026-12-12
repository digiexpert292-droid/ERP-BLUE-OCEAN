import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { accountCodes, monthEnd } from "@/lib/accounting-rules"
import { addDays, campusToday } from "@/lib/time"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { resetDb } from "@/test/db-reset"
import { setUpStandardChartFor } from "./accounts"
import { accountLedger, bookFor } from "./books"
import { postVoucherFor } from "./journal"

const today = campusToday()
const month = today.slice(0, 7)
const earlier = addDays(`${month}-01`, -10)

describe("cash and bank books, general ledger", () => {
  let admin: Context

  beforeEach(async () => {
    await resetDb()
    await seed(prisma, "Seed@12345")
    admin = await buildContext({ authUserId: SEED_ACCOUNTS.superAdmin.id })
    await setUpStandardChartFor(admin)
  })

  async function voucher(
    kind: string,
    date: string,
    lines: {
      account: string
      debit: number
      credit: number
      costCentre?: string
    }[],
  ) {
    const r = await postVoucherFor(admin, {
      kind,
      date,
      narration: `${kind} on ${date}`,
      lines,
    })
    if (!r.ok) throw new Error(r.error)
  }

  it("carries earlier entries into the opening balance and matches the cash book to the cash ledger", async () => {
    await voucher("CRV", earlier, [
      { account: accountCodes.cash, debit: 50000, credit: 0 },
      { account: accountCodes.feeIncome, debit: 0, credit: 50000 },
    ])
    await voucher("CPV", today, [
      { account: "5370", debit: 2000, credit: 0, costCentre: "ADM" },
      { account: accountCodes.cash, debit: 0, credit: 2000 },
    ])
    await voucher("CRV", today, [
      { account: accountCodes.cash, debit: 8000, credit: 0 },
      { account: "4200", debit: 0, credit: 8000, costCentre: "ACA" },
    ])

    const book = await bookFor(admin, "cash", month)
    expect(book).toMatchObject({ opening: 50000, closing: 56000 })
    expect(book.lines.map((l) => [l.debit, l.credit, l.balance])).toEqual([
      [0, 2000, 48000],
      [8000, 0, 56000],
    ])
    const gl = await accountLedger(admin, accountCodes.cash, {
      from: `${month}-01`,
      to: monthEnd(month),
    })
    expect(gl.closing).toBe(book.closing)
  })

  it("shows only one cost centre's lines when filtered", async () => {
    await voucher("JV", today, [
      { account: "5370", debit: 2000, credit: 0, costCentre: "ADM" },
      { account: "5370", debit: 3000, credit: 0, costCentre: "ACA" },
      { account: accountCodes.bank, debit: 0, credit: 5000 },
    ])
    const adm = await accountLedger(admin, "5370", {
      from: `${month}-01`,
      to: today,
      costCentre: "ADM",
    })
    expect(adm.lines.map((l) => l.debit)).toEqual([2000])
    expect(adm.closing).toBe(2000)
    const all = await accountLedger(admin, "5370", {
      from: `${month}-01`,
      to: today,
    })
    expect(all.closing).toBe(5000)
  })

  it("names the bank book by account and refuses an unknown one", async () => {
    expect(
      (await bookFor(admin, { bank: accountCodes.bank }, month)).account.isBank,
    ).toBe(true)
    await expect(
      bookFor(admin, { bank: accountCodes.cash }, month),
    ).rejects.toThrow("Choose a bank account.")
  })
})
