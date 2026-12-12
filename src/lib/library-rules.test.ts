import { describe, expect, it } from "vitest"
import {
  borrowError,
  dueDateFor,
  fineFor,
  loanPolicy,
  mostIssued,
  outstandingFine,
  queuePosition,
  renew,
  renewError,
  stockCheck,
  titleError,
  loanState,
  finesByMonth,
  type Loan,
  type Reservation,
} from "@/lib/library-rules"

const loan = (patch: Partial<Loan> = {}): Loan => ({
  id: "L1",
  copyId: "C1",
  memberId: "M1",
  issuedOn: "2026-10-01",
  dueOn: "2026-10-15",
  renewals: 0,
  ...patch,
})

describe("loan policy", () => {
  it("lends students 3 books for 14 days and staff 5 for 30", () => {
    expect(loanPolicy).toEqual({
      Student: { maxBooks: 3, days: 14 },
      Staff: { maxBooks: 5, days: 30 },
    })
    expect(dueDateFor("Student", "2026-10-01")).toBe("2026-10-15")
    expect(dueDateFor("Staff", "2026-10-01")).toBe("2026-10-31")
  })
})

describe("fineFor", () => {
  it("charges nothing up to the end of the 2-day grace period", () => {
    expect(
      fineFor({ dueOn: "2026-10-15", returnedOn: "2026-10-10" }, "2026-10-28"),
    ).toBe(0)
    expect(
      fineFor({ dueOn: "2026-10-15", returnedOn: "2026-10-17" }, "2026-10-28"),
    ).toBe(0)
  })
  it("charges PKR 20 a day after the grace period", () => {
    expect(
      fineFor({ dueOn: "2026-10-15", returnedOn: "2026-10-18" }, "2026-10-28"),
    ).toBe(20)
    expect(
      fineFor({ dueOn: "2026-10-15", returnedOn: "2026-10-22" }, "2026-10-28"),
    ).toBe(100)
  })
  it("counts an open loan up to today", () => {
    expect(fineFor({ dueOn: "2026-10-15" }, "2026-10-20")).toBe(60)
  })
  it("never charges more than PKR 500", () => {
    expect(fineFor({ dueOn: "2026-06-01" }, "2026-10-28")).toBe(500)
  })
})

describe("outstandingFine", () => {
  it("takes off what was paid and nothing is owed once waived", () => {
    const late = loan({ returnedOn: "2026-10-22" })
    expect(outstandingFine(late, "2026-10-28")).toBe(100)
    expect(outstandingFine({ ...late, finePaid: 40 }, "2026-10-28")).toBe(60)
    expect(outstandingFine({ ...late, fineWaived: true }, "2026-10-28")).toBe(0)
  })
})

describe("borrowError", () => {
  const ok = {
    kind: "Student" as const,
    activeLoans: 0,
    finesOwed: 0,
    copyOut: false,
    reservedByOther: false,
  }
  it("lets a member in good standing borrow", () => {
    expect(borrowError(ok)).toBeNull()
    expect(borrowError({ ...ok, activeLoans: 2, finesOwed: 200 })).toBeNull()
    expect(borrowError({ ...ok, kind: "Staff", activeLoans: 4 })).toBeNull()
  })
  it("refuses with the reason", () => {
    expect(borrowError({ ...ok, activeLoans: 3 })).toMatch(/limit of 3/i)
    expect(borrowError({ ...ok, kind: "Staff", activeLoans: 5 })).toMatch(
      /limit of 5/i,
    )
    expect(borrowError({ ...ok, finesOwed: 201 })).toMatch(/fines/i)
    expect(borrowError({ ...ok, copyOut: true })).toMatch(/already on loan/i)
    expect(borrowError({ ...ok, reservedByOther: true })).toMatch(/reserved/i)
  })
})

describe("renewError and renew", () => {
  it("allows two renewals of a loan that is not late", () => {
    expect(
      renewError({ loan: loan(), today: "2026-10-14", reservedByOther: false }),
    ).toBeNull()
    expect(
      renewError({
        loan: loan({ renewals: 1 }),
        today: "2026-10-14",
        reservedByOther: false,
      }),
    ).toBeNull()
  })
  it("refuses after two renewals, when reserved, when fined or returned", () => {
    expect(
      renewError({
        loan: loan({ renewals: 2 }),
        today: "2026-10-14",
        reservedByOther: false,
      }),
    ).toMatch(/twice/i)
    expect(
      renewError({ loan: loan(), today: "2026-10-14", reservedByOther: true }),
    ).toMatch(/reserved/i)
    expect(
      renewError({ loan: loan(), today: "2026-10-20", reservedByOther: false }),
    ).toMatch(/fine/i)
    expect(
      renewError({
        loan: loan({ returnedOn: "2026-10-12" }),
        today: "2026-10-14",
        reservedByOther: false,
      }),
    ).toMatch(/returned/i)
  })
  it("still renews inside the grace period, when no fine is due", () => {
    expect(
      renewError({ loan: loan(), today: "2026-10-17", reservedByOther: false }),
    ).toBeNull()
  })
  it("sets a new due date from today and counts the renewal", () => {
    expect(renew(loan(), "Student", "2026-10-14")).toMatchObject({
      dueOn: "2026-10-28",
      renewals: 1,
    })
  })
})

describe("queuePosition", () => {
  const r = (
    id: string,
    memberId: string,
    placedOn: string,
    status: Reservation["status"] = "Waiting",
  ): Reservation => ({
    id,
    titleId: "T1",
    memberId,
    placedOn,
    status,
  })
  it("counts waiting reservations in the order they were placed", () => {
    const list = [
      r("1", "A", "2026-10-03"),
      r("2", "B", "2026-10-01"),
      r("3", "C", "2026-09-30", "Cancelled"),
      r("4", "D", "2026-09-29", "Collected"),
    ]
    expect(queuePosition(list, "T1", "B")).toBe(1)
    expect(queuePosition(list, "T1", "A")).toBe(2)
    expect(queuePosition(list, "T1", "C")).toBeNull()
    expect(queuePosition(list, "T2", "A")).toBeNull()
  })
})

describe("stockCheck", () => {
  it("sorts copies into found, missing and unexpected", () => {
    const copies = [
      { id: "C1", status: "Available" as const },
      { id: "C2", status: "Reserved" as const },
      { id: "C3", status: "On loan" as const },
      { id: "C4", status: "Available" as const },
      { id: "C5", status: "Missing" as const },
    ]
    expect(stockCheck(copies, ["C1", "C2", "C3", "C9"])).toEqual({
      found: ["C1", "C2"],
      missing: ["C4"],
      unexpected: ["C3", "C9"],
    })
  })
})

describe("mostIssued", () => {
  it("counts loans per title, most first, ties by title id", () => {
    const titles: Record<string, string> = {
      C1: "T2",
      C2: "T2",
      C3: "T1",
      C4: "T3",
    }
    const loans = ["C1", "C2", "C3", "C4", "C3"].map((copyId, i) =>
      loan({ id: `L${i}`, copyId }),
    )
    expect(mostIssued(loans, (c) => titles[c]!, 2)).toEqual([
      { titleId: "T1", count: 2 },
      { titleId: "T2", count: 2 },
    ])
  })
})

describe("titleError", () => {
  const ok = {
    title: "Clean Code",
    author: "Robert C. Martin",
    category: "Computing",
    shelf: "CO-1",
    copies: 2,
    isbn: "978-0132350884",
  }
  it("accepts a complete title", () => {
    expect(titleError(ok, [])).toBeNull()
    expect(titleError({ ...ok, isbn: "" }, [])).toBeNull()
  })
  it("needs title, author, category, shelf and 1–20 copies, and a new ISBN", () => {
    expect(titleError({ ...ok, title: " " }, [])).toMatch(/title/i)
    expect(titleError({ ...ok, author: "" }, [])).toMatch(/author/i)
    expect(titleError({ ...ok, category: "" }, [])).toMatch(/category/i)
    expect(titleError({ ...ok, shelf: "" }, [])).toMatch(/shelf/i)
    expect(titleError({ ...ok, copies: 0 }, [])).toMatch(/1 to 20/)
    expect(titleError({ ...ok, copies: 21 }, [])).toMatch(/1 to 20/)
    expect(titleError(ok, ["978-0132350884"])).toMatch(/already/i)
  })
})

describe("loanState", () => {
  it("reads returned, overdue, due soon (2 days or less) or due", () => {
    expect(loanState(loan({ returnedOn: "2026-10-10" }), "2026-10-28")).toBe(
      "Returned",
    )
    expect(loanState(loan(), "2026-10-16")).toBe("Overdue")
    expect(loanState(loan(), "2026-10-15")).toBe("Due soon")
    expect(loanState(loan(), "2026-10-13")).toBe("Due soon")
    expect(loanState(loan(), "2026-10-12")).toBe("Due")
  })
})

describe("finesByMonth", () => {
  it("adds collected and waived fines by the month of return, oldest first", () => {
    const rows = finesByMonth([
      loan({
        id: "a",
        dueOn: "2026-09-01",
        returnedOn: "2026-09-10",
        finePaid: 140,
      }),
      loan({
        id: "b",
        dueOn: "2026-09-20",
        returnedOn: "2026-10-01",
        fineWaived: true,
      }),
      loan({
        id: "c",
        dueOn: "2026-10-01",
        returnedOn: "2026-10-08",
        finePaid: 100,
      }),
      loan({ id: "d", dueOn: "2026-10-01", returnedOn: "2026-10-02" }),
      loan({ id: "e", dueOn: "2026-10-01" }),
    ])
    expect(rows).toEqual([
      { month: "2026-09", collected: 140, waived: 0 },
      { month: "2026-10", collected: 100, waived: 180 },
    ])
  })
})
