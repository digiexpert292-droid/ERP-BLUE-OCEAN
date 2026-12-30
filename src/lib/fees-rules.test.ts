import { describe, expect, it } from "vitest"
import {
  bankRowsFrom,
  carryForward,
  challanAmount,
  challanNumber,
  dayClose,
  isDefaulter,
  linkStatus,
  reconcile,
  siblingDiscounts,
  structureTotals,
  waiverError,
} from "@/lib/fees-rules"

describe("challanAmount", () => {
  const c = {
    dueOn: "2026-11-10",
    validUntil: "2026-11-30",
    amount: 5400,
    lateFee: 500,
  }
  it("charges no late fee on the due date", () => {
    expect(challanAmount(c, "2026-11-10")).toEqual({
      payable: 5400,
      late: false,
      expired: false,
    })
  })
  it("adds the late fee from the next day until valid-until", () => {
    expect(challanAmount(c, "2026-11-11")).toEqual({
      payable: 5900,
      late: true,
      expired: false,
    })
    expect(challanAmount(c, "2026-11-30")).toEqual({
      payable: 5900,
      late: true,
      expired: false,
    })
  })
  it("refuses payment after valid-until", () => {
    expect(challanAmount(c, "2026-12-01")).toEqual({
      payable: 0,
      late: true,
      expired: true,
    })
  })
})

describe("siblingDiscounts", () => {
  const policy = { second: 10, thirdPlus: 15 }
  it("gives one child nothing", () => {
    expect(
      siblingDiscounts([{ id: "a", admittedOn: "2024-04-01" }], policy),
    ).toEqual({ a: 0 })
  })
  it("lets the eldest pay full and discounts the rest by admission order", () => {
    const kids = [
      { id: "c", admittedOn: "2026-04-01" },
      { id: "a", admittedOn: "2022-04-01" },
      { id: "d", admittedOn: "2026-08-01" },
      { id: "b", admittedOn: "2024-04-01" },
    ]
    expect(siblingDiscounts(kids, policy)).toEqual({
      a: 0,
      b: 10,
      c: 15,
      d: 15,
    })
  })
})

describe("carryForward", () => {
  it("adds arrears to the bill", () => {
    expect(carryForward(5000, 2000)).toEqual({
      payable: 7000,
      advanceLeft: 0,
      arrears: 2000,
    })
  })
  it("uses advance but never goes below zero", () => {
    expect(carryForward(5000, -8000)).toEqual({
      payable: 0,
      advanceLeft: 3000,
      arrears: 0,
    })
    expect(carryForward(5000, -1000)).toEqual({
      payable: 4000,
      advanceLeft: 0,
      arrears: 0,
    })
  })
})

describe("isDefaulter", () => {
  const rule = { minDaysOverdue: 15, minAmount: 1000 }
  it("counts the boundary day and the minimum amount", () => {
    expect(
      isDefaulter(
        { dueOn: "2026-10-01", outstanding: 1000 },
        "2026-10-16",
        rule,
      ),
    ).toBe(true)
    expect(
      isDefaulter(
        { dueOn: "2026-10-01", outstanding: 1000 },
        "2026-10-15",
        rule,
      ),
    ).toBe(false)
    expect(
      isDefaulter(
        { dueOn: "2026-10-01", outstanding: 999 },
        "2026-11-30",
        rule,
      ),
    ).toBe(false)
  })
})

describe("reconcile", () => {
  const open = [
    { ref: "CH-26-00001", payable: 5400 },
    { ref: "CH-26-00002", payable: 6000 },
  ]
  it("labels matched, differing, duplicate and unknown rows", () => {
    const result = reconcile(
      [
        { date: "2026-11-05", reference: " ch-26-00001 ", amount: 5400 },
        { date: "2026-11-06", reference: "CH-26-00001", amount: 5400 },
        { date: "2026-11-06", reference: "CH-26-00002", amount: 5000 },
        { date: "2026-11-07", reference: "XYZ", amount: 100 },
      ],
      open,
    )
    expect(result.map((r) => r.status)).toEqual([
      "Matched",
      "Duplicate",
      "Amount differs",
      "Unmatched",
    ])
    expect(result[0]!.ref).toBe("CH-26-00001")
    expect(result[3]!.ref).toBeUndefined()
  })
})

describe("dayClose", () => {
  it("is all zeros with no payments", () => {
    expect(dayClose([], 0)).toEqual({
      byMethod: {},
      total: 0,
      expectedCash: 0,
      variance: 0,
      needsNote: false,
    })
  })
  it("flags a cash shortfall", () => {
    const r = dayClose(
      [
        { method: "Cash", amount: 5000 },
        { method: "Cash", amount: 3000 },
        { method: "Bank transfer", amount: 7000 },
      ],
      7500,
    )
    expect(r).toEqual({
      byMethod: { Cash: 8000, "Bank transfer": 7000 },
      total: 15000,
      expectedCash: 8000,
      variance: -500,
      needsNote: true,
    })
  })
  it("takes cash refunds off the cash expected, not off the total", () => {
    expect(dayClose([{ method: "Cash", amount: 8000 }], 5000, 3000)).toEqual({
      byMethod: { Cash: 8000 },
      total: 8000,
      expectedCash: 5000,
      variance: 0,
      needsNote: false,
    })
  })
})

describe("waiverError", () => {
  const w = { amount: 1000, outstanding: 5000, requestedBy: "Imran Butt" }
  it("accepts a valid waiver", () => {
    expect(waiverError({ ...w, approver: "Ayesha Khan" })).toBeNull()
  })
  it("refuses bad amounts and self-approval", () => {
    expect(waiverError({ ...w, amount: 0 })).not.toBeNull()
    expect(waiverError({ ...w, amount: 6000 })).not.toBeNull()
    expect(waiverError({ ...w, approver: "Imran Butt" })).toMatch(/approve/i)
  })
})

describe("linkStatus", () => {
  const l = { createdOn: "2026-11-01", validDays: 7 }
  it("expires the day after its last valid day", () => {
    expect(linkStatus(l, "2026-11-08")).toBe("Active")
    expect(linkStatus(l, "2026-11-09")).toBe("Expired")
    expect(linkStatus({ ...l, paidOn: "2026-11-03" }, "2026-12-01")).toBe(
      "Paid",
    )
  })
})

describe("challanNumber and bankRowsFrom", () => {
  it("formats the challan number", () => {
    expect(challanNumber(7, 2026)).toBe("CH-26-00007")
  })
  it("skips the header, blanks and bad amounts", () => {
    expect(
      bankRowsFrom([
        ["date", "reference", "amount"],
        ["2026-11-05", "CH-26-00007", "5,400"],
        [""],
        ["2026-11-06", "x", "abc"],
      ]),
    ).toEqual([{ date: "2026-11-05", reference: "CH-26-00007", amount: 5400 }])
  })
})

describe("structureTotals", () => {
  it("adds heads by frequency and gives a yearly figure", () => {
    const lines = [
      { amount: 5000, frequency: "Monthly" as const },
      { amount: 2000, frequency: "Term" as const },
      { amount: 1500, frequency: "Term" as const },
      { amount: 15000, frequency: "Once" as const },
    ]
    expect(structureTotals(lines, 2)).toEqual({
      monthly: 5000,
      perTerm: 3500,
      once: 15000,
      yearly: 82000,
    })
  })
})
