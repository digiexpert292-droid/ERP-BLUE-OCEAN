import { describe, expect, it } from "vitest"
import {
  allocate,
  buildInstalments,
  instalmentStatus,
  invoiceStatus,
  lateFeeDue,
  scheduleStart,
  spreadReduction,
  type InstalmentLike,
  type InvoiceLike,
} from "./finance-rules"

const inst = (
  seq: number,
  dueOn: string,
  amount: number,
  paid = 0,
  extra: Partial<InstalmentLike> = {},
): InstalmentLike => ({
  seq,
  label: `Instalment ${seq}`,
  dueOn,
  amount,
  paid,
  lateFee: 0,
  waived: false,
  ...extra,
})

const invoice = (
  instalments: InstalmentLike[],
  extra: Partial<InvoiceLike> = {},
): InvoiceLike => ({
  total: instalments.reduce((n, i) => n + i.amount + i.lateFee, 0),
  paid: instalments.reduce((n, i) => n + i.paid, 0),
  cancelled: false,
  instalments,
  ...extra,
})

const plan = { lateFee: 2000, graceDays: 7 }

describe("scheduleStart", () => {
  it("counts from the batch start when enrolling before it", () => {
    expect(scheduleStart("2026-10-05", "2026-09-20")).toBe("2026-10-05")
  })

  it("counts from the enrolment day for a late joiner", () => {
    expect(scheduleStart("2026-10-05", "2026-12-07")).toBe("2026-12-07")
  })

  it("gives a late joiner a first instalment due today, not overdue", () => {
    const rows = buildInstalments(
      50_000,
      "4",
      scheduleStart("2026-10-05", "2026-12-07"),
      "PKR",
    )
    expect(rows.map((r) => r.due)).toEqual([
      "2026-12-07",
      "2027-03-07",
      "2027-06-07",
      "2027-09-07",
    ])
  })
})

describe("buildInstalments with a batch end", () => {
  it("moves instalments due after the batch end back to the end date", () => {
    const rows = buildInstalments(50_000, "4", "2026-12-07", "PKR", "2027-06-25")
    expect(rows.map((r) => r.due)).toEqual([
      "2026-12-07",
      "2027-03-07",
      "2027-06-07",
      "2027-06-25",
    ])
    expect(rows.reduce((n, r) => n + r.amount, 0)).toBe(50_000)
  })

  it("leaves the dates alone when the batch ends after the last one", () => {
    const rows = buildInstalments(50_000, "2", "2026-10-05", "PKR", "2027-09-30")
    expect(rows.map((r) => r.due)).toEqual(["2026-10-05", "2027-03-05"])
  })
})

describe("allocate", () => {
  it("pays the oldest instalment first and reports what is left over", () => {
    const inv = invoice([
      inst(1, "2026-01-01", 30000),
      inst(2, "2026-04-01", 25000),
    ])
    expect(allocate(inv, 40000)).toEqual({
      rows: [
        { label: "Instalment 1", amount: 30000, clears: true },
        { label: "Instalment 2", amount: 10000, clears: false },
      ],
      unallocated: 0,
    })
    expect(allocate(inv, 60000).unallocated).toBe(5000)
  })

  it("includes a charged late fee and skips waived instalments", () => {
    const inv = invoice([
      inst(1, "2026-01-01", 30000, 30000),
      inst(2, "2026-04-01", 25000, 0, { waived: true }),
      inst(3, "2026-07-01", 25000, 0, { lateFee: 2000 }),
    ])
    expect(allocate(inv, 27000)).toEqual({
      rows: [{ label: "Instalment 3", amount: 27000, clears: true }],
      unallocated: 0,
    })
  })
})

describe("instalmentStatus and lateFeeDue", () => {
  const due = inst(1, "2026-11-01", 25000)

  it("is Due until the grace days pass, then Overdue with the plan's late fee", () => {
    expect(instalmentStatus(due, "2026-11-08", plan.graceDays)).toBe("Due")
    expect(lateFeeDue(due, "2026-11-08", plan)).toBe(0)
    expect(instalmentStatus(due, "2026-11-09", plan.graceDays)).toBe("Overdue")
    expect(lateFeeDue(due, "2026-11-09", plan)).toBe(2000)
  })

  it("charges the late fee only once and not on paid or waived instalments", () => {
    expect(lateFeeDue({ ...due, lateFee: 2000 }, "2026-12-01", plan)).toBe(0)
    expect(lateFeeDue({ ...due, paid: 25000 }, "2026-12-01", plan)).toBe(0)
    expect(lateFeeDue({ ...due, waived: true }, "2026-12-01", plan)).toBe(0)
  })

  it("knows Paid, Partial and Waived", () => {
    expect(instalmentStatus({ ...due, paid: 25000 }, "2026-12-01", 7)).toBe(
      "Paid",
    )
    expect(instalmentStatus({ ...due, paid: 5000 }, "2026-11-02", 7)).toBe(
      "Partial",
    )
    expect(instalmentStatus({ ...due, waived: true }, "2026-12-01", 7)).toBe(
      "Waived",
    )
    // A charged late fee must be paid too.
    expect(
      instalmentStatus({ ...due, paid: 25000, lateFee: 2000 }, "2026-12-01", 7),
    ).toBe("Overdue")
  })
})

describe("invoiceStatus", () => {
  const today = "2026-12-01"
  it("puts Cancelled before Paid before Overdue before Partial before Issued", () => {
    const overdue = [
      inst(1, "2026-10-01", 30000, 10000),
      inst(2, "2027-01-01", 20000),
    ]
    expect(invoiceStatus(invoice(overdue, { cancelled: true }), today, 7)).toBe(
      "Cancelled",
    )
    expect(invoiceStatus(invoice(overdue), today, 7)).toBe("Overdue")
    const partial = [
      inst(1, "2026-11-30", 30000, 10000),
      inst(2, "2027-01-01", 20000),
    ]
    expect(invoiceStatus(invoice(partial), today, 7)).toBe("Partial")
    const issued = [inst(1, "2026-12-15", 30000)]
    expect(invoiceStatus(invoice(issued), today, 7)).toBe("Issued")
    const paid = [inst(1, "2026-10-01", 30000, 30000)]
    expect(invoiceStatus(invoice(paid), today, 7)).toBe("Paid")
  })
})

describe("spreadReduction", () => {
  const four = [
    inst(1, "2026-09-01", 30000, 30000),
    inst(2, "2026-12-01", 25000),
    inst(3, "2027-03-01", 25000),
    inst(4, "2027-06-01", 20000),
  ]

  it("reduces unpaid instalments from the last one backwards", () => {
    expect(spreadReduction(four, 30000)).toEqual([
      { seq: 3, amount: 15000 },
      { seq: 4, amount: 0 },
    ])
  })

  it("never goes below what is already paid", () => {
    const partlyPaid = [
      inst(1, "2026-09-01", 30000, 30000),
      inst(2, "2026-12-01", 25000, 20000),
    ]
    expect(spreadReduction(partlyPaid, 5000)).toEqual([
      { seq: 2, amount: 20000 },
    ])
  })

  it("refuses a reduction larger than the unpaid total", () => {
    expect(() => spreadReduction(four, 70001)).toThrow(
      "more than the unpaid fee",
    )
  })
})
