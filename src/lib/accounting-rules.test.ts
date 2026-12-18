import { describe, expect, it } from "vitest"
import {
  accountCodes,
  accountError,
  ageing,
  balanceOf,
  balanceSheet,
  budgetVariance,
  closingEntry,
  depreciationSchedule,
  ledger,
  matchBank,
  postings,
  profitAndLoss,
  trialBalance,
  voucherError,
  voucherFixedSide,
  forCostCentre,
  reconciliationStatement,
  previousPeriod,
  yearStartFor,
  completeMonths,
  billError,
  billPaymentError,
  assetError,
  depreciationRun,
  disposal,
  yearCloseChecklist,
  monthEnd,
  reverseEntry,
  standardChart,
  financialYearFor,
  type Account,
  type JournalEntry,
  type JournalLine,
} from "@/lib/accounting-rules"

const accounts: Account[] = [
  { code: "1100", name: "Cash", type: "Asset", isCash: true },
  { code: "1110", name: "Bank", type: "Asset", isBank: true },
  { code: "2100", name: "Payables", type: "Liability" },
  { code: "3100", name: "Capital", type: "Equity" },
  { code: "3200", name: "Retained earnings", type: "Equity" },
  { code: "4100", name: "Fee income", type: "Income" },
  { code: "5300", name: "Rent", type: "Expense" },
]

const dr = (
  account: string,
  amount: number,
  costCentre?: string,
): JournalLine => ({
  account,
  debit: amount,
  credit: 0,
  costCentre,
})
const cr = (
  account: string,
  amount: number,
  costCentre?: string,
): JournalLine => ({
  account,
  debit: 0,
  credit: amount,
  costCentre,
})

const entry = (
  id: string,
  date: string,
  lines: JournalLine[],
  source: JournalEntry["source"] = "Manual",
): JournalEntry => ({
  id,
  number: `JV-${id}`,
  kind: "JV",
  date,
  narration: `Entry ${id}`,
  lines,
  source,
})

const sample: JournalEntry[] = [
  entry("1", "2026-07-01", [dr("1110", 500000), cr("3100", 500000)]),
  entry("2", "2026-07-10", [dr("1100", 80000), cr("4100", 80000, "GRW")]),
  entry("3", "2026-08-05", [dr("5300", 30000, "GRW"), cr("1110", 30000)]),
]

describe("voucherError", () => {
  it("accepts a balanced two-line voucher", () => {
    expect(voucherError(sample[0]!)).toBeNull()
  })
  it("refuses a voucher out by one rupee", () => {
    expect(
      voucherError({
        date: "2026-07-01",
        lines: [dr("1100", 1001), cr("4100", 1000)],
      }),
    ).toMatch(/balance/i)
  })
  it("refuses a single-line voucher", () => {
    expect(
      voucherError({ date: "2026-07-01", lines: [dr("1100", 0)] }),
    ).toMatch(/two lines/i)
  })
  it("refuses a line with both debit and credit", () => {
    expect(
      voucherError({
        date: "2026-07-01",
        lines: [{ account: "1100", debit: 100, credit: 100 }, cr("4100", 0)],
      }),
    ).toMatch(/debit or a credit/i)
  })
  it("refuses the same account on both sides", () => {
    expect(
      voucherError({
        date: "2026-07-01",
        lines: [cr("1100", 1000), dr("1100", 1000)],
      }),
    ).toMatch(/both the debit and the credit side/i)
  })
  it("refuses a line with neither side", () => {
    expect(
      voucherError({
        date: "2026-07-01",
        lines: [dr("1100", 100), cr("4100", 100), dr("5300", 0)],
      }),
    ).toMatch(/debit or a credit/i)
  })
  it("refuses paisa and negative amounts", () => {
    expect(
      voucherError({
        date: "2026-07-01",
        lines: [dr("1100", 10.5), cr("4100", 10.5)],
      }),
    ).toMatch(/whole rupees/i)
    expect(
      voucherError({
        date: "2026-07-01",
        lines: [dr("1100", -5), cr("4100", -5)],
      }),
    ).toMatch(/debit or a credit/i)
  })
  it("refuses a voucher dated in a closed year", () => {
    expect(voucherError(sample[0]!, "2026-06-30")).toBeNull()
    expect(
      voucherError({ ...sample[0]!, date: "2026-06-30" }, "2026-06-30"),
    ).toMatch(/closed/i)
  })
})

describe("balanceOf", () => {
  it("reads balances in the account's normal direction", () => {
    expect(balanceOf("Asset", 100, 30)).toBe(70)
    expect(balanceOf("Expense", 100, 30)).toBe(70)
    expect(balanceOf("Income", 100, 30)).toBe(-70)
    expect(balanceOf("Liability", 0, 50)).toBe(50)
  })
})

describe("ledger", () => {
  it("carries an opening balance and a running balance", () => {
    const l = ledger(sample, "1110", "2026-08-01", "2026-08-31", "Asset")
    expect(l.opening).toBe(500000)
    expect(l.lines).toHaveLength(1)
    expect(l.lines[0]).toMatchObject({
      debit: 0,
      credit: 30000,
      balance: 470000,
    })
    expect(l.closing).toBe(470000)
  })
  it("orders lines by date and keeps the balance running", () => {
    const l = ledger(sample, "1110", "2026-07-01", "2026-12-31", "Asset")
    expect(l.opening).toBe(0)
    expect(l.lines.map((x) => x.balance)).toEqual([500000, 470000])
  })
})

describe("trialBalance", () => {
  it("has equal totals", () => {
    const tb = trialBalance(accounts, sample, "2026-12-31")
    expect(tb.totalDebit).toBe(tb.totalCredit)
    expect(tb.totalDebit).toBe(580000)
    expect(tb.rows.find((r) => r.account.code === "4100")).toMatchObject({
      debit: 0,
      credit: 80000,
    })
  })
  it("ignores entries after the date", () => {
    expect(trialBalance(accounts, sample, "2026-07-05").totalDebit).toBe(500000)
  })
})

describe("profitAndLoss", () => {
  it("nets income against expenses", () => {
    const pl = profitAndLoss(accounts, sample, "2026-07-01", "2026-08-31")
    expect(pl.totalIncome).toBe(80000)
    expect(pl.totalExpenses).toBe(30000)
    expect(pl.net).toBe(50000)
  })
  it("filters by cost centre", () => {
    const withOther = [
      ...sample,
      entry("4", "2026-08-06", [dr("5300", 5000, "ONL"), cr("1100", 5000)]),
    ]
    const pl = profitAndLoss(
      accounts,
      withOther,
      "2026-07-01",
      "2026-08-31",
      "ONL",
    )
    expect(pl.totalIncome).toBe(0)
    expect(pl.totalExpenses).toBe(5000)
  })
  it("leaves out year-close entries", () => {
    const close = closingEntry(
      accounts,
      sample,
      "2026-07-01",
      "2026-08-31",
      "3200",
    )
    const pl = profitAndLoss(
      accounts,
      [...sample, close],
      "2026-07-01",
      "2026-08-31",
    )
    expect(pl.net).toBe(50000)
  })
})

describe("balanceSheet", () => {
  it("balances with the current year's profit", () => {
    const bs = balanceSheet(accounts, sample, "2026-12-31", "2026-07-01")
    expect(bs.currentProfit).toBe(50000)
    expect(bs.totalAssets).toBe(550000)
    expect(bs.totalLiabilitiesAndEquity).toBe(bs.totalAssets)
  })
  it("balances for an empty set of entries", () => {
    const bs = balanceSheet(accounts, [], "2026-12-31", "2026-07-01")
    expect(bs.totalAssets).toBe(0)
    expect(bs.totalLiabilitiesAndEquity).toBe(0)
  })
  it("balances when an earlier year was never closed", () => {
    const bs = balanceSheet(accounts, sample, "2026-12-31", "2026-08-01")
    expect(bs.currentProfit).toBe(-30000)
    expect(bs.totalLiabilitiesAndEquity).toBe(bs.totalAssets)
  })
  it("balances after a year close", () => {
    const close = closingEntry(
      accounts,
      sample,
      "2026-07-01",
      "2026-08-31",
      "3200",
    )
    const bs = balanceSheet(
      accounts,
      [...sample, close],
      "2026-12-31",
      "2026-09-01",
    )
    expect(bs.currentProfit).toBe(0)
    expect(bs.equity.find((r) => r.account.code === "3200")?.amount).toBe(50000)
    expect(bs.totalLiabilitiesAndEquity).toBe(bs.totalAssets)
  })
})

describe("matchBank", () => {
  it("matches each statement line once, nearest date first", () => {
    const book = [
      { id: "b1", date: "2026-09-10", amount: -5000 },
      { id: "b2", date: "2026-09-12", amount: -5000 },
    ]
    const bank = [{ id: "s1", date: "2026-09-12", amount: -5000 }]
    const m = matchBank(book, bank, 3)
    expect(m.find((x) => x.status === "Matched")?.book?.id).toBe("b2")
    expect(
      m.filter((x) => x.status === "Unpresented").map((x) => x.book?.id),
    ).toEqual(["b1"])
  })
  it("leaves lines outside the window or with other amounts unmatched", () => {
    const m = matchBank(
      [{ id: "b1", date: "2026-09-01", amount: 1000 }],
      [
        { id: "s1", date: "2026-09-05", amount: 1000 },
        { id: "s2", date: "2026-09-01", amount: -200 },
      ],
      3,
    )
    expect(m.map((x) => x.status).sort()).toEqual([
      "Not in books",
      "Not in books",
      "Unpresented",
    ])
  })
})

describe("depreciationSchedule", () => {
  it("starts the month after a mid-month purchase", () => {
    const s = depreciationSchedule(
      {
        cost: 120000,
        salvage: 0,
        purchasedOn: "2026-01-15",
        method: "Straight line",
        lifeMonths: 12,
      },
      "2026-03-31",
    )
    expect(s.map((r) => r.month)).toEqual(["2026-02", "2026-03"])
    expect(s[0]).toMatchObject({ charge: 10000, bookValue: 110000 })
  })
  it("starts the same month for a purchase on the 1st", () => {
    const s = depreciationSchedule(
      {
        cost: 120000,
        salvage: 0,
        purchasedOn: "2026-01-01",
        method: "Straight line",
        lifeMonths: 12,
      },
      "2026-01-31",
    )
    expect(s.map((r) => r.month)).toEqual(["2026-01"])
  })
  it("never goes below salvage value", () => {
    const s = depreciationSchedule(
      {
        cost: 100000,
        salvage: 10000,
        purchasedOn: "2024-01-01",
        method: "Straight line",
        lifeMonths: 7,
      },
      "2026-12-31",
    )
    expect(s).toHaveLength(7)
    expect(s.at(-1)!.bookValue).toBe(10000)
    expect(s.reduce((n, r) => n + r.charge, 0)).toBe(90000)
  })
  it("reducing balance never reaches zero in one step", () => {
    const s = depreciationSchedule(
      {
        cost: 50000,
        salvage: 0,
        purchasedOn: "2026-01-01",
        method: "Reducing balance",
        ratePercent: 100,
      },
      "2026-06-30",
    )
    expect(s[0]!.bookValue).toBeGreaterThan(0)
    expect(s.every((r) => r.charge > 0 && r.bookValue > 0)).toBe(true)
    expect(s[1]!.charge).toBeLessThan(s[0]!.charge)
  })
  it("leaves out the month still running", () => {
    const s = depreciationSchedule(
      {
        cost: 12000,
        salvage: 0,
        purchasedOn: "2026-10-01",
        method: "Straight line",
        lifeMonths: 12,
      },
      "2026-10-28",
    )
    expect(s).toEqual([])
  })
})

describe("ageing", () => {
  it("puts bills in buckets by days late", () => {
    const a = ageing(
      [
        { due: "2026-10-28", outstanding: 100 },
        { due: "2026-09-28", outstanding: 200 },
        { due: "2026-09-27", outstanding: 300 },
        { due: "2026-07-01", outstanding: 400 },
        { due: "2026-08-01", outstanding: 0 },
      ],
      "2026-10-28",
    )
    expect(a).toEqual({
      Current: 100,
      "1–30": 200,
      "31–60": 300,
      "61–90": 0,
      "90+": 400,
    })
  })
})

describe("budgetVariance", () => {
  it("flags spending near and over budget", () => {
    expect(budgetVariance(100000, 95000)).toEqual({
      variance: 5000,
      percentUsed: 95,
      status: "Near",
    })
    expect(budgetVariance(100000, 50000).status).toBe("Under")
    expect(budgetVariance(100000, 120000)).toMatchObject({
      variance: -20000,
      status: "Over",
    })
    expect(budgetVariance(0, 0)).toEqual({
      variance: 0,
      percentUsed: 0,
      status: "Under",
    })
  })
})

describe("closingEntry", () => {
  it("zeroes income and expense into retained earnings", () => {
    const close = closingEntry(
      accounts,
      sample,
      "2026-07-01",
      "2026-08-31",
      "3200",
    )
    expect(voucherError(close)).toBeNull()
    expect(close.source).toBe("Year close")
    const tb = trialBalance(accounts, [...sample, close], "2026-08-31")
    expect(tb.rows.find((r) => r.account.code === "4100")).toBeUndefined()
    expect(tb.rows.find((r) => r.account.code === "5300")).toBeUndefined()
    expect(tb.rows.find((r) => r.account.code === "3200")).toMatchObject({
      credit: 50000,
    })
  })
})

describe("postings", () => {
  it("posts a cash fee payment to cash and fee income", () => {
    const e = postings.feePayment({
      id: "p1",
      date: "2026-10-01",
      amountPkr: 25000,
      method: "Cash",
      receipt: "RCP-1",
    })
    expect(voucherError(e)).toBeNull()
    expect(e.kind).toBe("CRV")
    expect(e.lines).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ account: accountCodes.cash, debit: 25000 }),
        expect.objectContaining({
          account: accountCodes.feeIncome,
          credit: 25000,
        }),
      ]),
    )
  })
  it("posts a bank fee payment as a bank receipt", () => {
    const e = postings.feePayment({
      id: "p2",
      date: "2026-10-01",
      amountPkr: 25000,
      method: "Bank transfer",
      receipt: "RCP-2",
    })
    expect(e.kind).toBe("BRV")
    expect(e.lines[0]!.account).toBe(accountCodes.bank)
  })
  it("posts an expense to its category", () => {
    const e = postings.expense({
      id: "e1",
      date: "2026-10-02",
      amountPkr: 9000,
      method: "Cash",
      category: "Marketing",
      description: "Flyers",
    })
    expect(voucherError(e)).toBeNull()
    expect(e.kind).toBe("CPV")
    expect(e.lines[0]!.account).toBe(accountCodes.expenseFor("Marketing"))
  })
  it("posts payroll gross, net and tax", () => {
    const e = postings.payroll({
      month: "2026-09",
      paidOn: "2026-10-01",
      gross: 300000,
      tax: 15000,
      net: 285000,
    })
    expect(voucherError(e)).toBeNull()
    expect(e.kind).toBe("BPV")
  })
  it("rounds converted amounts to whole rupees", () => {
    const e = postings.feePayment({
      id: "p3",
      date: "2026-10-01",
      amountPkr: 1234.6,
      method: "Card",
      receipt: "RCP-3",
    })
    expect(voucherError(e)).toBeNull()
    expect(e.lines[0]!.debit).toBe(1235)
  })
})

describe("accountError", () => {
  const codes = ["1100", "4100"]
  it("needs a unique numeric code, a name and a type", () => {
    expect(
      accountError({ code: "1100", name: "Cash", type: "Asset" }, codes),
    ).toMatch(/already/i)
    expect(
      accountError({ code: "11a", name: "Cash", type: "Asset" }, codes),
    ).toMatch(/digits/i)
    expect(
      accountError({ code: "1120", name: " ", type: "Asset" }, codes),
    ).toMatch(/name/i)
    expect(
      accountError({ code: "1120", name: "Petty cash", type: "" }, codes),
    ).toMatch(/type/i)
    expect(
      accountError({ code: "1120", name: "Petty cash", type: "Asset" }, codes),
    ).toBeNull()
  })
})

describe("voucherFixedSide", () => {
  it("fixes the cash or bank side of payment and receipt vouchers", () => {
    expect(voucherFixedSide("CPV")).toEqual({
      account: accountCodes.cash,
      side: "Credit",
    })
    expect(voucherFixedSide("CRV")).toEqual({
      account: accountCodes.cash,
      side: "Debit",
    })
    expect(voucherFixedSide("BPV")).toEqual({
      account: accountCodes.bank,
      side: "Credit",
    })
    expect(voucherFixedSide("BRV")).toEqual({
      account: accountCodes.bank,
      side: "Debit",
    })
    expect(voucherFixedSide("JV")).toBeNull()
  })
})

describe("reverseEntry", () => {
  it("swaps every line's sides in a new journal voucher", () => {
    const r = reverseEntry(sample[2]!, "2026-10-28")
    expect(r).toMatchObject({
      kind: "JV",
      date: "2026-10-28",
      source: "Manual",
    })
    expect(r.number).toBe("JV-REV-JV-3")
    expect(r.lines).toEqual([
      { account: "5300", debit: 0, credit: 30000, costCentre: "GRW" },
      { account: "1110", debit: 30000, credit: 0, costCentre: undefined },
    ])
    expect(trialBalance(accounts, [sample[2]!, r], "2026-12-31").rows).toEqual(
      [],
    )
  })
})

describe("forCostCentre", () => {
  it("keeps only the lines of one cost centre", () => {
    const only = forCostCentre(sample, "GRW")
    expect(only.flatMap((e) => e.lines)).toHaveLength(2)
    expect(profitAndLoss(accounts, only, "2026-07-01", "2026-08-31").net).toBe(
      50000,
    )
  })
  it("returns every entry when no centre is given", () => {
    expect(forCostCentre(sample)).toBe(sample)
  })
})

describe("reconciliationStatement", () => {
  it("walks the bank balance to the book balance", () => {
    const matches = matchBank(
      [
        { id: "b1", date: "2026-09-02", amount: 50000 },
        { id: "b2", date: "2026-09-20", amount: -12000 },
        { id: "b3", date: "2026-09-30", amount: 8000 },
      ],
      [
        { id: "s1", date: "2026-09-03", amount: 50000 },
        { id: "s2", date: "2026-09-15", amount: -350 },
        { id: "s3", date: "2026-09-25", amount: 900 },
      ],
      3,
    )
    // opening 100,000 → bank 150,550; book 146,000
    const r = reconciliationStatement(150550, matches)
    expect(r).toEqual({
      bankBalance: 150550,
      unpresented: 12000,
      inTransit: 8000,
      chargesNotInBooks: 350,
      creditsNotInBooks: 900,
      bookBalance: 146000,
    })
  })
})

describe("previousPeriod", () => {
  it("is the same length, ending the day before", () => {
    expect(previousPeriod("2026-10-01", "2026-10-31")).toEqual({
      from: "2026-08-31",
      to: "2026-09-30",
    })
    expect(previousPeriod("2026-07-01", "2026-10-28")).toEqual({
      from: "2026-03-03",
      to: "2026-06-30",
    })
  })
})

describe("yearStartFor", () => {
  it("finds the July–June financial year a date falls in", () => {
    expect(yearStartFor("2026-10-28")).toBe("2026-07-01")
    expect(yearStartFor("2026-07-01")).toBe("2026-07-01")
    expect(yearStartFor("2026-06-30")).toBe("2025-07-01")
  })
})

describe("completeMonths", () => {
  it("counts months that have ended since the year began", () => {
    expect(completeMonths("2026-07-01", "2026-10-28")).toBe(3)
    expect(completeMonths("2026-07-01", "2026-10-31")).toBe(4)
    expect(completeMonths("2026-07-01", "2026-07-15")).toBe(0)
    expect(completeMonths("2025-07-01", "2027-01-01")).toBe(12)
  })
})

describe("bill postings", () => {
  const bill = {
    id: "BILL-09",
    date: "2026-10-20",
    vendorName: "Al-Noor Printers",
    number: "ANP-1",
    description: "Banners",
    amount: 24000,
    account: "5320",
    costCentre: "MKT",
  }
  it("posts a bill to the expense and accounts payable", () => {
    const e = postings.bill(bill)
    expect(voucherError(e)).toBeNull()
    expect(e).toMatchObject({
      kind: "JV",
      number: "JV-BILL-09",
      source: "Bills",
    })
    expect(e.lines).toEqual([
      { account: "5320", debit: 24000, credit: 0, costCentre: "MKT" },
      { account: accountCodes.payables, debit: 0, credit: 24000 },
    ])
  })
  it("pays a bill from the bank, or from cash for a cash payment", () => {
    const pay = {
      billId: "BILL-09",
      date: "2026-10-25",
      amount: 10000,
      vendorName: "Al-Noor Printers",
      billNumber: "ANP-1",
    }
    const bank = postings.billPayment({ ...pay, method: "Cheque" })
    expect(voucherError(bank)).toBeNull()
    expect(bank).toMatchObject({ kind: "BPV", number: "BPV-BILL-09" })
    expect(bank.lines[1]!.account).toBe(accountCodes.bank)
    const cash = postings.billPayment({ ...pay, method: "Cash" })
    expect(cash).toMatchObject({ kind: "CPV", number: "CPV-BILL-09" })
    expect(cash.lines[1]!.account).toBe(accountCodes.cash)
  })
})

describe("billError", () => {
  const ok = {
    vendorId: "VEN-01",
    number: "ANP-9",
    date: "2026-10-20",
    due: "2026-11-19",
    amount: 5000,
    account: "5320",
  }
  it("checks vendor, number, dates and amount", () => {
    expect(billError(ok, [])).toBeNull()
    expect(billError({ ...ok, vendorId: "" }, [])).toMatch(/vendor/i)
    expect(billError(ok, ["ANP-9"])).toMatch(/already/i)
    expect(billError({ ...ok, due: "2026-10-01" }, [])).toMatch(/due date/i)
    expect(billError({ ...ok, amount: 0 }, [])).toMatch(/amount/i)
    expect(billError({ ...ok, account: "" }, [])).toMatch(/expense account/i)
  })
})

describe("billPaymentError", () => {
  it("allows any whole amount up to what is outstanding", () => {
    expect(billPaymentError(5000, 5000)).toBeNull()
    expect(billPaymentError(5001, 5000)).toMatch(/outstanding/i)
    expect(billPaymentError(0, 5000)).toMatch(/amount/i)
  })
})

const lab = {
  account: "1510",
  cost: 120000,
  salvage: 0,
  purchasedOn: "2026-01-01",
  method: "Straight line" as const,
  lifeMonths: 12,
  costCentre: "ACA",
}

describe("assetError", () => {
  const ok = {
    tag: "FA-9",
    name: "Printer",
    cost: 50000,
    salvage: 5000,
    purchasedOn: "2026-10-01",
    method: "Straight line",
    lifeMonths: 36,
  }
  it("checks tag, cost, salvage and the method's life or rate", () => {
    expect(assetError(ok, [])).toBeNull()
    expect(assetError(ok, ["FA-9"])).toMatch(/already/i)
    expect(assetError({ ...ok, name: "" }, [])).toMatch(/name/i)
    expect(assetError({ ...ok, cost: 0 }, [])).toMatch(/cost/i)
    expect(assetError({ ...ok, salvage: 50000 }, [])).toMatch(/salvage/i)
    expect(assetError({ ...ok, lifeMonths: 0 }, [])).toMatch(/life/i)
    expect(
      assetError(
        {
          ...ok,
          method: "Reducing balance",
          lifeMonths: undefined,
          ratePercent: 0,
        },
        [],
      ),
    ).toMatch(/rate/i)
    expect(
      assetError(
        {
          ...ok,
          method: "Reducing balance",
          lifeMonths: undefined,
          ratePercent: 100,
        },
        [],
      ),
    ).toMatch(/rate/i)
    expect(
      assetError(
        {
          ...ok,
          method: "Reducing balance",
          lifeMonths: undefined,
          ratePercent: 25,
        },
        [],
      ),
    ).toBeNull()
  })
})

describe("depreciationRun", () => {
  it("makes one JV for the month with a line per cost centre", () => {
    const e = depreciationRun(
      [lab, { ...lab, costCentre: "GRW" }, { ...lab }],
      "2026-03",
    )!
    expect(voucherError(e)).toBeNull()
    expect(e).toMatchObject({
      number: "JV-DEP-2026-03",
      date: "2026-03-31",
      source: "Depreciation",
    })
    expect(e.lines).toEqual([
      {
        account: accountCodes.depreciation,
        debit: 20000,
        credit: 0,
        costCentre: "ACA",
      },
      {
        account: accountCodes.depreciation,
        debit: 10000,
        credit: 0,
        costCentre: "GRW",
      },
      {
        account: accountCodes.accumulatedDepreciation,
        debit: 0,
        credit: 30000,
      },
    ])
  })
  it("is null when nothing depreciates that month", () => {
    expect(depreciationRun([lab], "2025-12")).toBeNull()
    expect(depreciationRun([lab], "2027-02")).toBeNull()
  })
})

describe("disposal", () => {
  it("removes the asset and shows a gain or loss", () => {
    // 3 months gone by 2026-03-31: book value 90,000
    const loss = disposal(lab, "2026-04-10", 80000)
    expect(loss).toMatchObject({
      accumulated: 30000,
      bookValue: 90000,
      gain: -10000,
    })
    expect(voucherError(loss.entry)).toBeNull()
    expect(loss.entry.lines).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          account: accountCodes.lossOnDisposal,
          debit: 10000,
        }),
        expect.objectContaining({ account: "1510", credit: 120000 }),
      ]),
    )
    const gain = disposal(lab, "2026-04-10", 95000)
    expect(gain.gain).toBe(5000)
    expect(voucherError(gain.entry)).toBeNull()
    expect(gain.entry.lines).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          account: accountCodes.gainOnDisposal,
          credit: 5000,
        }),
      ]),
    )
  })
})

describe("yearCloseChecklist", () => {
  const year = { startsOn: "2026-07-01", endsOn: "2026-08-31" }
  const dep = (month: string): JournalEntry => ({
    ...entry(
      `d${month}`,
      monthEnd(month),
      [
        dr(accountCodes.depreciation, 100),
        cr(accountCodes.accumulatedDepreciation, 100),
      ],
      "Depreciation",
    ),
    number: `JV-DEP-${month}`,
  })
  const base = {
    accounts: [
      ...accounts,
      { code: "5200", name: "Depreciation", type: "Expense" as const },
      { code: "1590", name: "Acc dep", type: "Asset" as const },
    ],
    year,
    today: "2026-09-15",
    unreconciledBankLines: 0,
    draftVouchers: 0,
  }
  it("passes when every check is met", () => {
    const items = yearCloseChecklist({
      ...base,
      entries: [...sample, dep("2026-07"), dep("2026-08")],
    })
    expect(items).toHaveLength(5)
    expect(items.every((i) => i.ok)).toBe(true)
  })
  it("names what is missing", () => {
    const items = yearCloseChecklist({
      ...base,
      today: "2026-08-20",
      entries: [...sample, dep("2026-08")],
      unreconciledBankLines: 2,
      draftVouchers: 1,
    })
    const failed = Object.fromEntries(items.map((i) => [i.label, i]))
    expect(failed["The year has ended"]!.ok).toBe(false)
    expect(failed["Bank reconciled for last month"]!.ok).toBe(false)
    expect(failed["No draft vouchers"]!.ok).toBe(false)
    expect(failed["Depreciation run for every month"]).toMatchObject({
      ok: false,
    })
    expect(failed["Depreciation run for every month"]!.detail).toMatch(
      /2026-07/,
    )
    expect(failed["Trial balance balances"]!.ok).toBe(true)
  })
})

describe("standardChart", () => {
  it("has unique codes and every account the automatic postings use", () => {
    const codes = accountCodes
    const all = standardChart.map((a) => a.code)
    expect(new Set(all).size).toBe(all.length)
    const fixed = Object.values(codes).filter(
      (v): v is string => typeof v === "string",
    )
    for (const code of fixed) expect(all).toContain(code)
    for (const a of standardChart) expect(accountError(a, [])).toBeNull()
    expect(standardChart.filter((a) => a.isCash).map((a) => a.code)).toEqual([
      codes.cash,
    ])
    expect(standardChart.filter((a) => a.isBank).map((a) => a.code)).toEqual([
      codes.bank,
    ])
  })

  it("names the July–June financial year a date falls in", () => {
    expect(financialYearFor("2026-11-27")).toEqual({
      name: "FY 2026–27",
      startsOn: "2026-07-01",
      endsOn: "2027-06-30",
    })
    expect(financialYearFor("2027-03-01").startsOn).toBe("2026-07-01")
  })
})

describe("yearCloseChecklist depreciation months", () => {
  it("only asks for months in which an asset depreciates", () => {
    const year = { startsOn: "2025-07-01", endsOn: "2026-06-30" }
    const base = {
      accounts: standardChart,
      entries: [],
      year,
      today: "2026-08-01",
      unreconciledBankLines: 0,
      draftVouchers: 0,
    }
    const item = (c: ReturnType<typeof yearCloseChecklist>) =>
      c.find((i) => i.label === "Depreciation run for every month")!
    expect(item(yearCloseChecklist(base)).ok).toBe(false)
    expect(
      item(yearCloseChecklist({ ...base, depreciationMonths: [] })).ok,
    ).toBe(true)
    expect(
      item(yearCloseChecklist({ ...base, depreciationMonths: ["2026-06"] }))
        .detail,
    ).toBe("Missing: 2026-06.")
  })
})
