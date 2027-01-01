import { describe, expect, it } from "vitest"
import {
  appraisalScore,
  appraisalYear,
  buildPayslip,
  contractState,
  DEFAULT_OFFICE,
  countWorkingDays,
  isLate,
  joiningShare,
  lateBy,
  monthEnd,
  monthlyTax,
  policyFrom,
  nextStage,
  stageError,
} from "./hr-rules"

describe("hr rules", () => {
  it("counts working days without Sundays and holidays", () => {
    // 2026-10-24 Sat … 2026-10-27 Tue; 25th is a Sunday, 26th a holiday.
    expect(countWorkingDays("2026-10-24", "2026-10-27", ["2026-10-26"])).toBe(2)
  })

  it("marks a check-in late after the office start plus grace", () => {
    expect(isLate("09:15", DEFAULT_OFFICE)).toBe(false)
    expect(isLate("09:16", DEFAULT_OFFICE)).toBe(true)
  })

  it("counts lateness from the institute's own start time, not 09:00", () => {
    const noon = { start: "12:00", end: "20:00", graceMinutes: 0 }
    expect(lateBy("13:00", noon)).toBe(60)
    expect(lateBy("11:50", noon)).toBe(0)
    expect(isLate("12:00", noon)).toBe(false)
    expect(isLate("12:01", noon)).toBe(true)
  })

  it("reads a contract's leave policy with defaults", () => {
    expect(policyFrom({ annual: 20 })).toEqual({
      Annual: 20,
      Casual: 10,
      Sick: 8,
    })
  })

  it("tells when a contract ends", () => {
    expect(contractState({}, "2026-10-01")).toBe("Active")
    expect(contractState({ end: "2026-09-30" }, "2026-10-01")).toBe("Expired")
    expect(contractState({ end: "2026-11-30" }, "2026-10-01")).toBe(
      "Ending soon",
    )
  })

  it("gives the last day of a month", () => {
    expect(monthEnd("2026-02")).toBe("2026-02-28")
    expect(monthEnd("2026-12")).toBe("2026-12-31")
  })

  it("pays a monthly trainer basic, allowances, extra hours, less unpaid leave and slab tax", () => {
    const slip = buildPayslip({
      payBasis: "Monthly",
      salary: 130_000,
      rate: 2000,
      allowances: 8000,
      hours: 64,
      isTrainer: true,
      unpaidDays: 2,
    })
    expect(slip.earnings.map((l) => l.amount)).toEqual([130_000, 8000, 8000])
    expect(slip.gross).toBe(146_000)
    // Tax is on what is left after the unpaid days.
    expect(slip.tax).toBe(monthlyTax(136_000, "Monthly"))
    expect(slip.deductions[1]).toEqual({
      label: "Unpaid leave 2 days",
      amount: 10_000,
    })
    expect(slip.net).toBe(146_000 - slip.tax - 10_000)
  })

  it("pays a new joiner from the joining date", () => {
    // 28–31 Dec 2026 are 4 of the month's 27 working days.
    expect(joiningShare("2026-12", "2026-12-28")).toBeCloseTo(4 / 27)
    expect(joiningShare("2026-12", "2026-12-01")).toBe(1)
    expect(joiningShare("2026-12", "2025-06-01")).toBe(1)
    // 1 Nov 2026 is a Sunday: starting on Monday the 2nd is the whole month.
    expect(joiningShare("2026-11", "2026-11-02")).toBe(1)
    const slip = buildPayslip({
      payBasis: "Monthly",
      salary: 31_000,
      allowances: 2700,
      hours: 0,
      isTrainer: false,
      unpaidDays: 0,
      share: 4 / 27,
      from: "2026-12-28",
    })
    expect(slip.earnings).toEqual([
      { label: "Basic salary (from 28 Dec)", amount: 4593 },
      { label: "Allowances", amount: 400 },
    ])
    expect(slip.net).toBe(4993)
  })

  it("never pays below zero for a month of unpaid leave", () => {
    const month = (unpaidDays: number, workingDays: number) =>
      buildPayslip({
        payBasis: "Monthly",
        salary: 130_000,
        allowances: 0,
        hours: 0,
        isTrainer: false,
        unpaidDays,
        workingDays,
      })
    expect(month(27, 27)).toMatchObject({ gross: 130_000, tax: 0, net: 0 })
    // February: all 24 working days away is the whole salary, not 24/26 of it.
    expect(month(24, 24).net).toBe(0)
    expect(month(23, 24).net).toBe(15_000)
  })

  it("pays an hourly trainer hours × rate with 10% withholding", () => {
    const slip = buildPayslip({
      payBasis: "Hourly",
      rate: 2500,
      allowances: 0,
      hours: 24,
      isTrainer: true,
      unpaidDays: 0,
    })
    expect(slip.gross).toBe(60_000)
    expect(slip.tax).toBe(6000)
    expect(slip.net).toBe(54_000)
  })
})

describe("appraisals", () => {
  it("runs the appraisal year from July to June", () => {
    expect(appraisalYear("2026-12-16")).toBe("2026-27")
    expect(appraisalYear("2027-06-30")).toBe("2026-27")
    expect(appraisalYear("2027-07-01")).toBe("2027-28")
  })

  it("averages the ratings to one decimal", () => {
    expect(appraisalScore([4, 4, 5, 3, 4])).toBe(4)
    expect(appraisalScore([5, 4, 4, 4, 4])).toBe(4.2)
    expect(appraisalScore([])).toBeNull()
  })
})

describe("recruitment stages", () => {
  it("moves one stage at a time towards Hired", () => {
    expect(nextStage("Applied")).toBe("Shortlisted")
    expect(nextStage("Offer")).toBe("Hired")
    expect(nextStage("Hired")).toBeNull()
    expect(stageError("Applied", "Shortlisted")).toBeNull()
    expect(stageError("Applied", "Offer")).toMatch(/next is Shortlisted/)
  })

  it("rejects from any open stage; final stages stay final", () => {
    expect(stageError("Interview", "Rejected")).toBeNull()
    expect(stageError("Hired", "Rejected")).toMatch(/already hired/)
    expect(stageError("Rejected", "Applied")).toMatch(/already rejected/)
  })
})
