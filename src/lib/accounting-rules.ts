import { addMonths, daysBetween } from "@/lib/finance-rules"
import { addDays } from "@/lib/time"

// Pure double-entry accounting rules, safe to import in client components
// (no sample data). Amounts are whole PKR; dates are "YYYY-MM-DD".

export type AccountType =
  "Asset" | "Liability" | "Equity" | "Income" | "Expense"

export type Account = {
  code: string
  name: string
  type: AccountType
  parent?: string
  isBank?: boolean
  isCash?: boolean
}

export const accountTypes: AccountType[] = [
  "Asset",
  "Liability",
  "Equity",
  "Income",
  "Expense",
]

export const normalSide: Record<AccountType, "Debit" | "Credit"> = {
  Asset: "Debit",
  Expense: "Debit",
  Liability: "Credit",
  Equity: "Credit",
  Income: "Credit",
}

/** Journal, cash payment / receipt, bank payment / receipt. */
export type VoucherKind = "JV" | "CPV" | "CRV" | "BPV" | "BRV"

export const voucherKinds: { kind: VoucherKind; label: string }[] = [
  { kind: "JV", label: "Journal voucher" },
  { kind: "CPV", label: "Cash payment" },
  { kind: "CRV", label: "Cash receipt" },
  { kind: "BPV", label: "Bank payment" },
  { kind: "BRV", label: "Bank receipt" },
]

export type JournalLine = {
  account: string
  debit: number
  credit: number
  costCentre?: string
  memo?: string
}

export type EntrySource =
  | "Fees"
  | "Expenses"
  | "Payroll"
  | "Depreciation"
  | "Bills"
  | "Manual"
  | "Year close"

export type JournalEntry = {
  id: string
  number: string
  kind: VoucherKind
  date: string
  narration: string
  lines: JournalLine[]
  source?: EntrySource
}

const sum = <T>(rows: T[], pick: (row: T) => number) =>
  rows.reduce((n, row) => n + pick(row), 0)

const isSingleSided = (l: JournalLine) =>
  (l.debit > 0 && l.credit === 0) || (l.credit > 0 && l.debit === 0)

/** Why a voucher can't be posted, or null when it can. */
export function voucherError(
  e: Pick<JournalEntry, "date" | "lines">,
  closedUpTo?: string,
): string | null {
  if (closedUpTo && e.date <= closedUpTo)
    return `The date falls in a closed financial year (closed up to ${closedUpTo}).`
  if (e.lines.length < 2) return "A voucher needs at least two lines."
  if (e.lines.some((l) => !l.account)) return "Every line needs an account."
  if (!e.lines.every(isSingleSided))
    return "Each line needs either a debit or a credit, not both."
  if (
    e.lines.some(
      (l) => !Number.isInteger(l.debit) || !Number.isInteger(l.credit),
    )
  )
    return "Amounts must be whole rupees."
  const debited = new Set(e.lines.filter((l) => l.debit).map((l) => l.account))
  const twoSided = e.lines.find((l) => l.credit && debited.has(l.account))
  if (twoSided)
    return `Account ${twoSided.account} is on both the debit and the credit side. Use it once, on one side.`
  const diff = sum(e.lines, (l) => l.debit) - sum(e.lines, (l) => l.credit)
  if (diff !== 0)
    return `Debits and credits don't balance (difference ${Math.abs(diff).toLocaleString("en-PK")}).`
  return null
}

/** Why a new account can't be added, or null when it can. */
export function accountError(
  a: { code: string; name: string; type: string },
  existingCodes: string[],
): string | null {
  const code = a.code.trim()
  if (!/^\d{3,6}$/.test(code)) return "The code must be 3 to 6 digits."
  if (existingCodes.includes(code)) return `Code ${code} is already used.`
  if (!a.name.trim()) return "Give the account a name."
  if (!accountTypes.includes(a.type as AccountType))
    return "Choose the account type."
  return null
}

/** A balance read in the account's normal direction (debit for assets). */
export function balanceOf(
  type: AccountType,
  debit: number,
  credit: number,
): number {
  return normalSide[type] === "Debit" ? debit - credit : credit - debit
}

/** Lines of `entries` that pass `keep`, with their entry. */
function linesWhere(
  entries: JournalEntry[],
  keep: (entry: JournalEntry, line: JournalLine) => boolean,
) {
  return entries.flatMap((entry) =>
    entry.lines
      .filter((line) => keep(entry, line))
      .map((line) => ({ entry, line })),
  )
}

/** Net debit (debit − credit) per account code. */
function netByAccount(rows: { line: JournalLine }[]) {
  const net = new Map<string, number>()
  for (const { line } of rows)
    net.set(
      line.account,
      (net.get(line.account) ?? 0) + line.debit - line.credit,
    )
  return net
}

const byDateThenNumber = (a: JournalEntry, b: JournalEntry) =>
  a.date.localeCompare(b.date) || a.number.localeCompare(b.number)

export function ledger(
  entries: JournalEntry[],
  account: string,
  from: string,
  to: string,
  type: AccountType,
) {
  const own = linesWhere(entries, (_, l) => l.account === account)
  const before = own.filter(({ entry }) => entry.date < from)
  const opening = balanceOf(
    type,
    sum(before, (r) => r.line.debit),
    sum(before, (r) => r.line.credit),
  )
  let balance = opening
  const lines = own
    .filter(({ entry }) => entry.date >= from && entry.date <= to)
    .sort((a, b) => byDateThenNumber(a.entry, b.entry))
    .map(({ entry, line }) => {
      balance += balanceOf(type, line.debit, line.credit)
      return {
        date: entry.date,
        number: entry.number,
        narration: line.memo || entry.narration,
        debit: line.debit,
        credit: line.credit,
        balance,
      }
    })
  return { opening, lines, closing: balance }
}

export function trialBalance(
  accounts: Account[],
  entries: JournalEntry[],
  asOf: string,
) {
  const net = netByAccount(linesWhere(entries, (e) => e.date <= asOf))
  const rows = accounts
    .map((account) => {
      const n = net.get(account.code) ?? 0
      return { account, debit: Math.max(n, 0), credit: Math.max(-n, 0) }
    })
    .filter((r) => r.debit !== 0 || r.credit !== 0)
  return {
    rows,
    totalDebit: sum(rows, (r) => r.debit),
    totalCredit: sum(rows, (r) => r.credit),
  }
}

export type StatementRow = { account: Account; amount: number }

/** Accounts of `type` with their non-zero balance from `net`. */
function statementRows(
  accounts: Account[],
  net: Map<string, number>,
  type: AccountType,
) {
  return accounts
    .filter((a) => a.type === type)
    .map((account) => {
      const n = net.get(account.code) ?? 0
      return {
        account,
        amount: balanceOf(type, Math.max(n, 0), Math.max(-n, 0)),
      }
    })
    .filter((r) => r.amount !== 0)
}

/** Income less expenses (credit − debit) over the given lines. */
function profitOf(accounts: Account[], rows: { line: JournalLine }[]) {
  const typeOf = new Map(accounts.map((a) => [a.code, a.type]))
  return sum(rows, ({ line }) => {
    const t = typeOf.get(line.account)
    return t === "Income" || t === "Expense" ? line.credit - line.debit : 0
  })
}

/** Profit & loss for a period; year-close entries are left out. */
export function profitAndLoss(
  accounts: Account[],
  entries: JournalEntry[],
  from: string,
  to: string,
  costCentre?: string,
) {
  const net = netByAccount(
    linesWhere(
      entries,
      (e, l) =>
        e.source !== "Year close" &&
        e.date >= from &&
        e.date <= to &&
        (!costCentre || l.costCentre === costCentre),
    ),
  )
  const income = statementRows(accounts, net, "Income")
  const expenses = statementRows(accounts, net, "Expense")
  const totalIncome = sum(income, (r) => r.amount)
  const totalExpenses = sum(expenses, (r) => r.amount)
  return {
    income,
    expenses,
    totalIncome,
    totalExpenses,
    net: totalIncome - totalExpenses,
  }
}

export const unclosedProfitAccount: Account = {
  code: "",
  name: "Profit of earlier years not yet closed",
  type: "Equity",
}

/**
 * Balance sheet as of a date. Profit since `yearStart` shows as current-year
 * profit; profit of earlier years that were never closed shows under equity,
 * so the sheet always balances.
 */
export function balanceSheet(
  accounts: Account[],
  entries: JournalEntry[],
  asOf: string,
  yearStart: string,
) {
  const upTo = linesWhere(entries, (e) => e.date <= asOf)
  const net = netByAccount(upTo)
  const assets = statementRows(accounts, net, "Asset")
  const liabilities = statementRows(accounts, net, "Liability")
  const equity = statementRows(accounts, net, "Equity")
  const earlier = profitOf(
    accounts,
    upTo.filter(({ entry }) => entry.date < yearStart),
  )
  if (earlier !== 0)
    equity.push({ account: unclosedProfitAccount, amount: earlier })
  const currentProfit = profitOf(
    accounts,
    upTo.filter(({ entry }) => entry.date >= yearStart),
  )
  const totalAssets = sum(assets, (r) => r.amount)
  const totalLiabilitiesAndEquity =
    sum(liabilities, (r) => r.amount) +
    sum(equity, (r) => r.amount) +
    currentProfit
  return {
    assets,
    liabilities,
    equity,
    currentProfit,
    totalAssets,
    totalLiabilitiesAndEquity,
  }
}

type BankRow = { id: string; date: string; amount: number }

export type BankMatch = {
  book?: BankRow
  bank?: BankRow
  status: "Matched" | "Unpresented" | "Not in books"
}

/**
 * Pairs book lines with statement lines of the same amount within
 * `windowDays`. Closest dates pair first, and each line pairs at most once.
 */
export function matchBank(
  book: BankRow[],
  bank: BankRow[],
  windowDays: number,
): BankMatch[] {
  const candidates = bank
    .flatMap((s) =>
      book
        .filter((b) => b.amount === s.amount)
        .map((b) => ({ s, b, gap: Math.abs(daysBetween(b.date, s.date)) })),
    )
    .filter((c) => c.gap <= windowDays)
    .sort(
      (x, y) =>
        x.gap - y.gap ||
        x.s.date.localeCompare(y.s.date) ||
        x.b.date.localeCompare(y.b.date),
    )
  const usedBook = new Set<string>()
  const usedBank = new Set<string>()
  const matched: BankMatch[] = []
  for (const { s, b } of candidates) {
    if (usedBook.has(b.id) || usedBank.has(s.id)) continue
    usedBook.add(b.id)
    usedBank.add(s.id)
    matched.push({ book: b, bank: s, status: "Matched" })
  }
  const rows: BankMatch[] = [
    ...matched,
    ...book
      .filter((b) => !usedBook.has(b.id))
      .map((b) => ({ book: b, status: "Unpresented" as const })),
    ...bank
      .filter((s) => !usedBank.has(s.id))
      .map((s) => ({ bank: s, status: "Not in books" as const })),
  ]
  const dateOf = (m: BankMatch) => (m.book ?? m.bank)!.date
  return rows.sort((a, b) => dateOf(a).localeCompare(dateOf(b)))
}

export type DepreciationMethod = "Straight line" | "Reducing balance"

/** "2026-02" → "2026-02-28". */
export function monthEnd(month: string) {
  const [y, m] = month.split("-").map(Number) as [number, number]
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10)
}

/**
 * Monthly depreciation for complete months up to `upTo`. A purchase after
 * the 1st starts the next month; book value never drops below salvage.
 */
export function depreciationSchedule(
  a: {
    cost: number
    salvage: number
    purchasedOn: string
    method: DepreciationMethod
    lifeMonths?: number
    ratePercent?: number
  },
  upTo: string,
): { month: string; charge: number; bookValue: number }[] {
  const purchaseMonth = `${a.purchasedOn.slice(0, 7)}-01`
  const firstMonth =
    a.purchasedOn === purchaseMonth
      ? purchaseMonth
      : addMonths(purchaseMonth, 1)
  const depreciable = a.cost - a.salvage
  const life = Math.max(a.lifeMonths ?? 1, 1)
  // Straight line spreads rounding so the life's charges add up exactly.
  const straightUpTo = (n: number) =>
    Math.round((depreciable * Math.min(n, life)) / life)
  const rate = Math.min(a.ratePercent ?? 0, 100)
  const schedule: { month: string; charge: number; bookValue: number }[] = []
  let bookValue = a.cost
  for (
    let day = firstMonth;
    monthEnd(day.slice(0, 7)) <= upTo;
    day = addMonths(day, 1)
  ) {
    const wanted =
      a.method === "Straight line"
        ? straightUpTo(schedule.length + 1) - straightUpTo(schedule.length)
        : Math.floor((bookValue * rate) / 1200)
    const charge = Math.min(wanted, bookValue - a.salvage)
    if (charge <= 0) break
    bookValue -= charge
    schedule.push({ month: day.slice(0, 7), charge, bookValue })
  }
  return schedule
}

export type AgeingBucket = "Current" | "1–30" | "31–60" | "61–90" | "90+"
export const ageingBuckets: AgeingBucket[] = [
  "Current",
  "1–30",
  "31–60",
  "61–90",
  "90+",
]

export function bucketFor(daysLate: number): AgeingBucket {
  if (daysLate <= 0) return "Current"
  if (daysLate <= 30) return "1–30"
  if (daysLate <= 60) return "31–60"
  if (daysLate <= 90) return "61–90"
  return "90+"
}

export function ageing(
  bills: { due: string; outstanding: number }[],
  today: string,
): Record<AgeingBucket, number> {
  const out = Object.fromEntries(ageingBuckets.map((b) => [b, 0])) as Record<
    AgeingBucket,
    number
  >
  for (const bill of bills)
    if (bill.outstanding > 0)
      out[bucketFor(daysBetween(bill.due, today))] += bill.outstanding
  return out
}

export function budgetVariance(budget: number, actual: number) {
  const percentUsed =
    budget > 0 ? Math.round((actual / budget) * 100) : actual > 0 ? 100 : 0
  const status: "Under" | "Near" | "Over" =
    actual > budget ? "Over" : percentUsed >= 90 ? "Near" : "Under"
  return { variance: budget - actual, percentUsed, status }
}

/** The JV that moves a year's income and expenses into retained earnings. */
export function closingEntry(
  accounts: Account[],
  entries: JournalEntry[],
  yearStart: string,
  yearEnd: string,
  retainedEarnings: string,
): JournalEntry {
  const profitTypes = new Set(
    accounts
      .filter((a) => a.type === "Income" || a.type === "Expense")
      .map((a) => a.code),
  )
  const net = netByAccount(
    linesWhere(
      entries,
      (e, l) =>
        e.source !== "Year close" &&
        e.date >= yearStart &&
        e.date <= yearEnd &&
        profitTypes.has(l.account),
    ),
  )
  const lines: JournalLine[] = [...net]
    .filter(([, n]) => n !== 0)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([account, n]) => ({
      account,
      debit: Math.max(-n, 0),
      credit: Math.max(n, 0),
    }))
  const profit = sum(lines, (l) => l.debit) - sum(lines, (l) => l.credit)
  if (profit !== 0)
    lines.push({
      account: retainedEarnings,
      debit: Math.max(-profit, 0),
      credit: Math.max(profit, 0),
      memo: profit > 0 ? "Profit for the year" : "Loss for the year",
    })
  return {
    id: `close-${yearEnd}`,
    number: `JV-CLOSE-${yearEnd.slice(0, 4)}`,
    kind: "JV",
    date: yearEnd,
    narration: `Closing entry for the year ${yearStart} to ${yearEnd}`,
    lines,
    source: "Year close",
  }
}

export const expenseCodes: Record<string, string> = {
  "Rent & utilities": "5300",
  "Awarding body fees": "5310",
  Marketing: "5320",
  "Software & IT": "5330",
  "Teaching materials": "5340",
  Maintenance: "5350",
  Events: "5360",
  "Office & stationery": "5370",
}

export const accountCodes = {
  cash: "1100",
  bank: "1110",
  payables: "2100",
  taxPayable: "2200",
  capital: "3100",
  retainedEarnings: "3200",
  feeIncome: "4100",
  salaries: "5100",
  depreciation: "5200",
  accumulatedDepreciation: "1590",
  generalExpenses: "5390",
  bankCharges: "5400",
  gainOnDisposal: "4210",
  lossOnDisposal: "5420",
  expenseFor: (category: string) => expenseCodes[category] ?? "5390",
}

const isCash = (method: string) => method === "Cash"
const rupees = Math.round

/** Account codes the app posts to by itself; they can be renamed but never switched off or deleted. */
export function isSystemAccount(code: string): boolean {
  return (
    Object.values(accountCodes).includes(code) ||
    Object.values(expenseCodes).includes(code)
  )
}

export const postings = {
  /** Dr Cash/Bank, Cr Fee income. */
  feePayment(p: {
    id: string
    date: string
    amountPkr: number
    method: string
    receipt: string
    costCentre?: string
  }): JournalEntry {
    const kind = isCash(p.method) ? "CRV" : "BRV"
    const amount = rupees(p.amountPkr)
    return {
      id: `fee-${p.id}`,
      number: `${kind}-${p.receipt}`,
      kind,
      date: p.date,
      narration: `Fee received, receipt ${p.receipt} (${p.method})`,
      source: "Fees",
      lines: [
        {
          account: isCash(p.method) ? accountCodes.cash : accountCodes.bank,
          debit: amount,
          credit: 0,
        },
        {
          account: accountCodes.feeIncome,
          debit: 0,
          credit: amount,
          costCentre: p.costCentre,
        },
      ],
    }
  },

  /** Dr the category's expense account, Cr Cash/Bank. */
  expense(e: {
    id: string
    date: string
    amountPkr: number
    method: string
    category: string
    description: string
    costCentre?: string
  }): JournalEntry {
    const kind = isCash(e.method) ? "CPV" : "BPV"
    const amount = rupees(e.amountPkr)
    return {
      id: `exp-${e.id}`,
      number: `${kind}-${e.id}`,
      kind,
      date: e.date,
      narration: e.description,
      source: "Expenses",
      lines: [
        {
          account: accountCodes.expenseFor(e.category),
          debit: amount,
          credit: 0,
          costCentre: e.costCentre,
        },
        {
          account: isCash(e.method) ? accountCodes.cash : accountCodes.bank,
          debit: 0,
          credit: amount,
        },
      ],
    }
  },

  /** Dr Salaries (gross), Cr Bank (net), Cr Tax payable (tax withheld). */
  payroll(r: {
    month: string
    paidOn: string
    gross: number
    tax: number
    net: number
  }): JournalEntry {
    const lines: JournalLine[] = [
      { account: accountCodes.salaries, debit: rupees(r.gross), credit: 0 },
      { account: accountCodes.bank, debit: 0, credit: rupees(r.net) },
    ]
    if (r.tax > 0)
      lines.push({
        account: accountCodes.taxPayable,
        debit: 0,
        credit: rupees(r.tax),
      })
    return {
      id: `pay-${r.month}`,
      number: `BPV-PAY-${r.month}`,
      kind: "BPV",
      date: r.paidOn,
      narration: `Salaries for ${r.month}`,
      source: "Payroll",
      lines,
    }
  },

  /** Dr the bill's expense account, Cr Accounts payable. */
  bill(b: {
    id: string
    date: string
    vendorName: string
    number: string
    description: string
    amount: number
    account: string
    costCentre?: string
  }): JournalEntry {
    const amount = rupees(b.amount)
    return {
      id: `bill-${b.id}`,
      number: `JV-${b.id}`,
      kind: "JV",
      date: b.date,
      narration: `${b.vendorName} bill ${b.number}: ${b.description}`,
      source: "Bills",
      lines: [
        {
          account: b.account,
          debit: amount,
          credit: 0,
          costCentre: b.costCentre,
        },
        { account: accountCodes.payables, debit: 0, credit: amount },
      ],
    }
  },

  /** Dr Accounts payable, Cr Bank (or Cash for a cash payment). */
  billPayment(p: {
    billId: string
    date: string
    amount: number
    method: string
    vendorName: string
    billNumber: string
  }): JournalEntry {
    const kind = isCash(p.method) ? "CPV" : "BPV"
    const amount = rupees(p.amount)
    return {
      id: `billpay-${p.billId}`,
      number: `${kind}-${p.billId}`,
      kind,
      date: p.date,
      narration: `Paid ${p.vendorName}, bill ${p.billNumber} (${p.method.toLowerCase()})`,
      source: "Bills",
      lines: [
        { account: accountCodes.payables, debit: amount, credit: 0 },
        {
          account: isCash(p.method) ? accountCodes.cash : accountCodes.bank,
          debit: 0,
          credit: amount,
        },
      ],
    }
  },
}

/** The cash or bank line a payment / receipt voucher always carries. */
export function voucherFixedSide(
  kind: VoucherKind,
): { account: string; side: "Debit" | "Credit" } | null {
  switch (kind) {
    case "CPV":
      return { account: accountCodes.cash, side: "Credit" }
    case "CRV":
      return { account: accountCodes.cash, side: "Debit" }
    case "BPV":
      return { account: accountCodes.bank, side: "Credit" }
    case "BRV":
      return { account: accountCodes.bank, side: "Debit" }
    default:
      return null
  }
}

/** The journal voucher that cancels `e`, dated `date`. */
/**
 * Why a voucher can't be reversed by hand, or null when it can. A voucher the
 * app posted belongs to a record (a receipt, an expense, a bill…), so it is
 * undone there; reversing only the books would leave the two disagreeing.
 * `sourceId` is the record it came from.
 */
export function reversalBlock(e: {
  kind: VoucherKind
  source?: EntrySource
  sourceId: string | null
}): string | null {
  switch (e.source) {
    case "Fees":
      return "This voucher comes from a fee receipt or refund. To cancel a receipt, void it in Finance › Payments & refunds; the books follow by themselves."
    case "Expenses":
      return "This voucher comes from an expense. Void the expense in Finance › Expenses & bills; the books follow by themselves."
    case "Payroll":
      return "This voucher comes from a paid payroll, which is final. Correct a mistake in next month's payroll."
    case "Bills":
      // A bill and every reversal are journal vouchers; a payment is not.
      return e.kind === "JV"
        ? "This voucher comes from a bill. Delete the bill in Finance › Expenses & bills; if it has payments, reverse their vouchers first."
        : null
    case "Depreciation":
      return e.sourceId
        ? null
        : "This voucher already cancels a depreciation run. Run that month again in Fixed assets instead."
    case "Year close":
      return "A year-close entry cannot be reversed."
    default:
      return e.sourceId
        ? "This voucher comes from a fixed asset. Delete or dispose of the asset in Accounting › Fixed assets."
        : null
  }
}

export function reverseEntry(e: JournalEntry, date: string): JournalEntry {
  return {
    id: `rev-${e.id}`,
    number: `JV-REV-${e.number}`,
    kind: "JV",
    date,
    narration: `Reversal of ${e.number}: ${e.narration}`,
    source: "Manual",
    lines: e.lines.map((l) => ({ ...l, debit: l.credit, credit: l.debit })),
  }
}

/** Entries cut down to one cost centre's lines; all entries when none is given. */
export function forCostCentre(
  entries: JournalEntry[],
  costCentre?: string,
): JournalEntry[] {
  if (!costCentre) return entries
  return entries
    .map((e) => ({
      ...e,
      lines: e.lines.filter((l) => l.costCentre === costCentre),
    }))
    .filter((e) => e.lines.length > 0)
}

/**
 * Bank reconciliation statement: balance as per bank, less unpresented
 * cheques, add deposits in transit, add bank charges not yet in the books,
 * less bank credits not yet in the books = balance as per bank book.
 */
export function reconciliationStatement(
  bankBalance: number,
  matches: BankMatch[],
) {
  const total = (rows: BankMatch[], pick: (m: BankMatch) => number) =>
    rows.reduce((n, m) => n + Math.abs(pick(m)), 0)
  const unmatchedBook = matches.filter((m) => m.status === "Unpresented")
  const notInBooks = matches.filter((m) => m.status === "Not in books")
  const unpresented = total(
    unmatchedBook.filter((m) => m.book!.amount < 0),
    (m) => m.book!.amount,
  )
  const inTransit = total(
    unmatchedBook.filter((m) => m.book!.amount > 0),
    (m) => m.book!.amount,
  )
  const chargesNotInBooks = total(
    notInBooks.filter((m) => m.bank!.amount < 0),
    (m) => m.bank!.amount,
  )
  const creditsNotInBooks = total(
    notInBooks.filter((m) => m.bank!.amount > 0),
    (m) => m.bank!.amount,
  )
  return {
    bankBalance,
    unpresented,
    inTransit,
    chargesNotInBooks,
    creditsNotInBooks,
    bookBalance:
      bankBalance -
      unpresented +
      inTransit +
      chargesNotInBooks -
      creditsNotInBooks,
  }
}

/** The period of the same length that ends the day before `from`. */
export function previousPeriod(from: string, to: string) {
  const prevTo = addDays(from, -1)
  return { from: addDays(prevTo, -daysBetween(from, to)), to: prevTo }
}

/** Start of the financial year (July–June by default) that `date` falls in. */
export function yearStartFor(date: string, startMonth = 7) {
  const year = Number(date.slice(0, 4))
  const month = Number(date.slice(5, 7))
  const startYear = month >= startMonth ? year : year - 1
  return `${startYear}-${String(startMonth).padStart(2, "0")}-01`
}

/** Months of a year (from `startsOn`) that have fully ended by `upTo`, at most 12. */
export function completeMonths(startsOn: string, upTo: string) {
  let n = 0
  while (n < 12 && monthEnd(addMonths(startsOn, n).slice(0, 7)) <= upTo) n++
  return n
}

/** Why a vendor bill can't be saved, or null when it can. */
export function billError(
  b: {
    vendorId: string
    number: string
    date: string
    due: string
    amount: number
    account: string
  },
  vendorBillNumbers: string[],
): string | null {
  if (!b.vendorId) return "Choose the vendor."
  if (!b.number.trim()) return "Enter the vendor's bill number."
  if (vendorBillNumbers.includes(b.number.trim()))
    return `Bill ${b.number.trim()} from this vendor is already entered.`
  if (!b.date || !b.due || b.due < b.date)
    return "The due date can't be before the bill date."
  if (!Number.isInteger(b.amount) || b.amount <= 0)
    return "Enter the amount in whole rupees."
  if (!b.account) return "Choose the expense account."
  return null
}

/** Why a bill payment can't be made, or null when it can. */
export function billPaymentError(
  amount: number,
  outstanding: number,
): string | null {
  if (!Number.isInteger(amount) || amount <= 0)
    return "Enter the amount in whole rupees."
  if (amount > outstanding)
    return `That is more than the ${outstanding.toLocaleString("en-PK")} outstanding.`
  return null
}

export type DepreciableAsset = {
  cost: number
  salvage: number
  purchasedOn: string
  method: DepreciationMethod
  lifeMonths?: number
  ratePercent?: number
}

/** Why a new fixed asset can't be added, or null when it can. */
export function assetError(
  a: Omit<Partial<DepreciableAsset>, "method"> & {
    tag: string
    name: string
    method: string
  },
  takenTags: string[],
): string | null {
  if (!a.tag.trim()) return "Give the asset a tag."
  if (takenTags.includes(a.tag.trim()))
    return `Tag ${a.tag.trim()} is already used.`
  if (!a.name.trim()) return "Give the asset a name."
  if (!a.purchasedOn) return "Enter the purchase date."
  if (!Number.isInteger(a.cost) || a.cost! <= 0)
    return "Enter the cost in whole rupees."
  const salvage = a.salvage ?? 0
  if (!Number.isInteger(salvage) || salvage < 0 || salvage >= a.cost!)
    return "Salvage value must be less than the cost."
  if (a.method === "Straight line") {
    if (!Number.isInteger(a.lifeMonths) || a.lifeMonths! < 1)
      return "Enter the useful life in months."
  } else if (a.method === "Reducing balance") {
    if (!a.ratePercent || a.ratePercent <= 0 || a.ratePercent >= 100)
      return "Enter a yearly rate between 1% and 99%."
  } else return "Choose the depreciation method."
  return null
}

/** One JV for a month's depreciation, a debit line per cost centre; null when nothing is due. */
export function depreciationRun(
  assets: (DepreciableAsset & { costCentre?: string })[],
  month: string,
): JournalEntry | null {
  const centres = new Map<string, number>()
  for (const a of assets) {
    const row = depreciationSchedule(a, monthEnd(month)).find(
      (r) => r.month === month,
    )
    if (row)
      centres.set(
        a.costCentre ?? "",
        (centres.get(a.costCentre ?? "") ?? 0) + row.charge,
      )
  }
  if (!centres.size) return null
  const total = [...centres.values()].reduce((n, v) => n + v, 0)
  return {
    id: `dep-${month}`,
    number: `JV-DEP-${month}`,
    kind: "JV",
    date: monthEnd(month),
    narration: `Depreciation for ${month}`,
    source: "Depreciation",
    lines: [
      ...[...centres]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([centre, amount]) => ({
          account: accountCodes.depreciation,
          debit: amount,
          credit: 0,
          costCentre: centre || undefined,
        })),
      {
        account: accountCodes.accumulatedDepreciation,
        debit: 0,
        credit: total,
      },
    ],
  }
}

/** Selling or scrapping an asset: its book value on `date` against the sale price. */
export function disposal(
  a: DepreciableAsset & { account: string; tag?: string },
  date: string,
  salePrice: number,
) {
  const accumulated = depreciationSchedule(a, date).reduce(
    (n, r) => n + r.charge,
    0,
  )
  const bookValue = a.cost - accumulated
  const gain = salePrice - bookValue
  const lines: JournalLine[] = [
    ...(salePrice > 0
      ? [{ account: accountCodes.bank, debit: salePrice, credit: 0 }]
      : []),
    ...(accumulated > 0
      ? [
          {
            account: accountCodes.accumulatedDepreciation,
            debit: accumulated,
            credit: 0,
          },
        ]
      : []),
    ...(gain < 0
      ? [{ account: accountCodes.lossOnDisposal, debit: -gain, credit: 0 }]
      : []),
    { account: a.account, debit: 0, credit: a.cost },
    ...(gain > 0
      ? [{ account: accountCodes.gainOnDisposal, debit: 0, credit: gain }]
      : []),
  ]
  const entry: JournalEntry = {
    id: `disposal-${a.tag ?? a.account}`,
    number: `JV-DISP-${a.tag ?? a.account}`,
    kind: "JV",
    date,
    narration: `Disposal of asset ${a.tag ?? ""}`.trim(),
    source: "Manual",
    lines,
  }
  return { accumulated, bookValue, gain, entry }
}

export type ChecklistItem = { label: string; ok: boolean; detail: string }

/** What must be true before a financial year can be closed. */
export function yearCloseChecklist(input: {
  accounts: Account[]
  entries: JournalEntry[]
  year: { startsOn: string; endsOn: string }
  today: string
  /** Statement or book lines left unexplained in last month's bank reconciliation. */
  unreconciledBankLines: number
  draftVouchers: number
  /** Months that need a depreciation run (some asset depreciates); every month when left out. */
  depreciationMonths?: string[]
}): ChecklistItem[] {
  const { accounts, entries, year, today } = input
  const upTo = today < year.endsOn ? today : year.endsOn
  const tb = trialBalance(accounts, entries, upTo)
  const posted = new Set(
    entries
      .filter((e) => e.source === "Depreciation")
      .map((e) => e.date.slice(0, 7)),
  )
  const missing: string[] = []
  for (
    let day = year.startsOn;
    monthEnd(day.slice(0, 7)) <= upTo;
    day = addMonths(day, 1)
  )
    if (
      !posted.has(day.slice(0, 7)) &&
      (!input.depreciationMonths ||
        input.depreciationMonths.includes(day.slice(0, 7)))
    )
      missing.push(day.slice(0, 7))
  const diff = tb.totalDebit - tb.totalCredit
  return [
    {
      label: "The year has ended",
      ok: today > year.endsOn,
      detail:
        today > year.endsOn
          ? `Ended ${year.endsOn}.`
          : `It ends on ${year.endsOn}.`,
    },
    {
      label: "Trial balance balances",
      ok: diff === 0,
      detail:
        diff === 0
          ? "Debits equal credits."
          : `Out by ${Math.abs(diff).toLocaleString("en-PK")}.`,
    },
    {
      label: "Bank reconciled for last month",
      ok: input.unreconciledBankLines === 0,
      detail:
        input.unreconciledBankLines === 0
          ? "Every bank line is in the books."
          : `${input.unreconciledBankLines} bank lines are not in the books yet.`,
    },
    {
      label: "Depreciation run for every month",
      ok: missing.length === 0,
      detail: missing.length
        ? `Missing: ${missing.join(", ")}.`
        : "Posted for every month so far.",
    },
    {
      label: "No draft vouchers",
      ok: input.draftVouchers === 0,
      detail: input.draftVouchers
        ? `${input.draftVouchers} drafts to post or delete.`
        : "No drafts.",
    },
  ]
}

// ---- The standard chart an institute starts from ("Set up the standard chart") ----

const sc = accountCodes

/** Accounts every screen and automatic posting relies on; the institute renames or adds to them. */
export const standardChart: Account[] = [
  { code: sc.cash, name: "Cash in hand", type: "Asset", isCash: true },
  {
    code: sc.bank,
    name: "Bank — current account",
    type: "Asset",
    isBank: true,
  },
  { code: "1200", name: "Advances & deposits", type: "Asset" },
  { code: "1500", name: "Furniture & fixtures", type: "Asset" },
  { code: "1510", name: "Computers & IT equipment", type: "Asset" },
  { code: "1520", name: "Office equipment", type: "Asset" },
  { code: "1530", name: "Generators & electrical", type: "Asset" },
  {
    code: sc.accumulatedDepreciation,
    name: "Accumulated depreciation",
    type: "Asset",
  },
  { code: sc.payables, name: "Accounts payable", type: "Liability" },
  { code: sc.taxPayable, name: "Withholding tax payable", type: "Liability" },
  { code: "2300", name: "Bank loan", type: "Liability" },
  { code: "2400", name: "Accrued expenses", type: "Liability" },
  { code: sc.capital, name: "Owner's capital", type: "Equity" },
  { code: sc.retainedEarnings, name: "Retained earnings", type: "Equity" },
  { code: "3300", name: "Owner's drawings", type: "Equity" },
  { code: sc.feeIncome, name: "Fee income", type: "Income" },
  { code: "4200", name: "Other income", type: "Income" },
  { code: "4300", name: "Bank profit", type: "Income" },
  {
    code: sc.gainOnDisposal,
    name: "Gain on disposal of assets",
    type: "Income",
  },
  { code: sc.salaries, name: "Salaries & wages", type: "Expense" },
  { code: sc.depreciation, name: "Depreciation", type: "Expense" },
  ...Object.entries(expenseCodes).map(([name, code]): Account => ({
    code,
    name,
    type: "Expense",
  })),
  { code: sc.generalExpenses, name: "General expenses", type: "Expense" },
  { code: sc.bankCharges, name: "Bank charges", type: "Expense" },
  { code: "5410", name: "Loan markup", type: "Expense" },
  {
    code: sc.lossOnDisposal,
    name: "Loss on disposal of assets",
    type: "Expense",
  },
]

export type CostCentreKind = "Campus" | "Department"

/** Cost centres an institute starts from. */
export const standardCostCentres: {
  code: string
  name: string
  kind: CostCentreKind
}[] = [
  { code: "MAIN", name: "Main campus", kind: "Campus" },
  { code: "ONL", name: "Online", kind: "Campus" },
  { code: "ACA", name: "Academics", kind: "Department" },
  { code: "ADM", name: "Admin", kind: "Department" },
  { code: "MKT", name: "Marketing", kind: "Department" },
]

/** The financial year (July–June) that `date` falls in, e.g. "FY 2026–27". */
export function financialYearFor(date: string) {
  const startsOn = yearStartFor(date)
  const y = Number(startsOn.slice(0, 4))
  return {
    name: `FY ${y}–${String(y + 1).slice(2)}`,
    startsOn,
    endsOn: addDays(addMonths(startsOn, 12), -1),
  }
}
