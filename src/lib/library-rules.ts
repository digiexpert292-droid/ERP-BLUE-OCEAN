import { daysBetween } from "@/lib/finance-rules"
import { addDays } from "@/lib/time"

// Pure library rules: loans, fines, renewals, reservations and stock checks.
// Safe to import in client components (no sample data). Amounts are whole PKR.

export type MemberKind = "Student" | "Staff"

export const loanPolicy: Record<
  MemberKind,
  { maxBooks: number; days: number }
> = {
  Student: { maxBooks: 3, days: 14 },
  Staff: { maxBooks: 5, days: 30 },
}

/** Late fine: free for the grace days after the due date, then per day, capped per loan. */
export const finePolicy = { graceDays: 2, perDay: 20, cap: 500 } as const

/** A member owing more than this can't borrow. */
export const fineBlockAbove = 200

/** How many times one loan can be renewed. */
export const maxRenewals = 2

export type CopyStatus =
  "Available" | "On loan" | "Reserved" | "Missing" | "Damaged"

export type Loan = {
  id: string
  copyId: string
  memberId: string
  issuedOn: string
  dueOn: string
  returnedOn?: string
  renewals: number
  finePaid?: number
  fineWaived?: boolean
}

export type Reservation = {
  id: string
  titleId: string
  memberId: string
  placedOn: string
  status: "Waiting" | "Ready" | "Collected" | "Cancelled"
}

export function dueDateFor(kind: MemberKind, issuedOn: string): string {
  return addDays(issuedOn, loanPolicy[kind].days)
}

/** Fine for a loan, counted to its return date or, while open, to today. */
export function fineFor(
  loan: Pick<Loan, "dueOn" | "returnedOn">,
  today: string,
): number {
  const late =
    daysBetween(loan.dueOn, loan.returnedOn ?? today) - finePolicy.graceDays
  return late > 0 ? Math.min(late * finePolicy.perDay, finePolicy.cap) : 0
}

/** What is still owed on a loan's fine after payments; nothing once waived. */
export function outstandingFine(loan: Loan, today: string): number {
  if (loan.fineWaived) return 0
  return Math.max(0, fineFor(loan, today) - (loan.finePaid ?? 0))
}

const pkr = (n: number) => `PKR ${n.toLocaleString("en-PK")}`

/** Why a copy can't be issued to a member, or null when it can. */
export function borrowError(input: {
  kind: MemberKind
  activeLoans: number
  finesOwed: number
  copyOut: boolean
  reservedByOther: boolean
}): string | null {
  if (input.copyOut) return "This copy is already on loan."
  if (input.reservedByOther) return "This title is reserved for another member."
  const { maxBooks } = loanPolicy[input.kind]
  if (input.activeLoans >= maxBooks)
    return `The member already has ${input.activeLoans} books — the limit of ${maxBooks}.`
  if (input.finesOwed > fineBlockAbove)
    return `The member owes ${pkr(input.finesOwed)} in fines; clear them to borrow again.`
  return null
}

/** Why a loan can't be renewed today, or null when it can. */
export function renewError(input: {
  loan: Loan
  today: string
  reservedByOther: boolean
}): string | null {
  const { loan, today } = input
  if (loan.returnedOn) return "This book has already been returned."
  if (loan.renewals >= maxRenewals)
    return "This loan has been renewed twice already."
  if (input.reservedByOther) return "Another member has reserved this title."
  if (fineFor(loan, today) > 0)
    return "The loan is overdue; settle the fine first."
  return null
}

export function renew(loan: Loan, kind: MemberKind, today: string): Loan {
  return {
    ...loan,
    dueOn: dueDateFor(kind, today),
    renewals: loan.renewals + 1,
  }
}

/** 1-based place in the waiting queue for a title, or null when not waiting. */
export function queuePosition(
  reservations: Reservation[],
  titleId: string,
  memberId: string,
): number | null {
  const queue = reservations
    .filter((r) => r.titleId === titleId && r.status === "Waiting")
    .sort(
      (a, b) =>
        a.placedOn.localeCompare(b.placedOn) || a.id.localeCompare(b.id),
    )
  const i = queue.findIndex((r) => r.memberId === memberId)
  return i < 0 ? null : i + 1
}

const onShelf = (s: CopyStatus) => s === "Available" || s === "Reserved"

/**
 * Compares scanned barcodes with the shelf: copies that should be there and
 * were scanned are found, ones not scanned are missing, and anything scanned
 * that shouldn't be on the shelf is unexpected.
 */
export function stockCheck(
  copies: { id: string; status: CopyStatus }[],
  scanned: string[],
): { found: string[]; missing: string[]; unexpected: string[] } {
  const seen = new Set(scanned)
  const shelf = new Set(
    copies.filter((c) => onShelf(c.status)).map((c) => c.id),
  )
  return {
    found: [...shelf].filter((id) => seen.has(id)),
    missing: [...shelf].filter((id) => !seen.has(id)),
    unexpected: [...seen].filter((id) => !shelf.has(id)),
  }
}

/** Titles by number of loans, most first; ties by title id. */
export function mostIssued(
  loans: Loan[],
  copyTitle: (copyId: string) => string,
  limit: number,
): { titleId: string; count: number }[] {
  const counts = new Map<string, number>()
  for (const l of loans) {
    const t = copyTitle(l.copyId)
    counts.set(t, (counts.get(t) ?? 0) + 1)
  }
  return [...counts]
    .map(([titleId, count]) => ({ titleId, count }))
    .sort((a, b) => b.count - a.count || a.titleId.localeCompare(b.titleId))
    .slice(0, limit)
}

/** Copies that can be added with one new title. */
export const maxNewCopies = 20

/** Why a new catalogue title can't be added, or null when it can. */
export function titleError(
  t: {
    title: string
    author: string
    category: string
    shelf: string
    copies: number
    isbn?: string
  },
  existingIsbns: string[],
): string | null {
  if (!t.title.trim()) return "Enter the book's title."
  if (!t.author.trim()) return "Enter the author."
  if (!t.category) return "Choose a category."
  if (!t.shelf.trim()) return "Enter the shelf."
  if (!Number.isInteger(t.copies) || t.copies < 1 || t.copies > maxNewCopies)
    return `Add 1 to ${maxNewCopies} copies.`
  const isbn = t.isbn?.trim()
  if (isbn && existingIsbns.includes(isbn))
    return `ISBN ${isbn} is already in the catalogue — add copies to that title instead.`
  return null
}

export type LoanState = "Due" | "Due soon" | "Overdue" | "Returned"

/** Days before the due date that a loan counts as "due soon". */
export const dueSoonDays = 2

export function loanState(
  loan: Pick<Loan, "dueOn" | "returnedOn">,
  today: string,
): LoanState {
  if (loan.returnedOn) return "Returned"
  const left = daysBetween(today, loan.dueOn)
  if (left < 0) return "Overdue"
  return left <= dueSoonDays ? "Due soon" : "Due"
}

/** Fines collected and waived per month of return, oldest month first. */
export function finesByMonth(
  loans: Loan[],
): { month: string; collected: number; waived: number }[] {
  const months = new Map<string, { collected: number; waived: number }>()
  for (const l of loans) {
    if (!l.returnedOn) continue
    const collected = l.finePaid ?? 0
    const waived = l.fineWaived ? fineFor(l, l.returnedOn) : 0
    if (!collected && !waived) continue
    const key = l.returnedOn.slice(0, 7)
    const row = months.get(key) ?? { collected: 0, waived: 0 }
    months.set(key, {
      collected: row.collected + collected,
      waived: row.waived + waived,
    })
  }
  return [...months]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, v]) => ({ month, ...v }))
}
