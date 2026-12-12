import { describe, expect, it } from "vitest"
import { aiFeatures, canRun, creditMeter, riskFor, type AiState } from "./rules"

const base: AiState = { moduleOn: true, used: 21_400, limit: 50_000, off: [] }

describe("aiFeatures", () => {
  it("lists five features with their credit costs", () => {
    expect(Object.fromEntries(aiFeatures.map((f) => [f.id, f.cost]))).toEqual({
      assistant: 5,
      quiz: 40,
      feedback: 15,
      summary: 20,
      "at-risk": 30,
    })
  })
})

describe("canRun", () => {
  it("allows a feature with credits left", () => {
    expect(canRun(base, "quiz")).toBeNull()
  })

  it("refuses when the cost is more than the credits left", () => {
    expect(canRun({ ...base, used: 49_970 }, "quiz")).toMatch(
      /Not enough AI credits/,
    )
    expect(canRun({ ...base, used: 49_960 }, "quiz")).toBeNull()
  })

  it("refuses a switched-off feature even with credits", () => {
    expect(canRun({ ...base, off: ["feedback"] }, "feedback")).toMatch(/off/)
    expect(canRun({ ...base, off: ["feedback"] }, "quiz")).toBeNull()
  })

  it("refuses everything when the module is off", () => {
    for (const f of aiFeatures)
      expect(canRun({ ...base, moduleOn: false }, f.id)).toMatch(/plan/)
  })
})

describe("creditMeter", () => {
  it("shows what is left and how full it is", () => {
    expect(creditMeter(0, 50_000)).toEqual({
      left: 50_000,
      percent: 0,
      tone: "ok",
    })
    expect(creditMeter(40_000, 50_000)).toEqual({
      left: 10_000,
      percent: 80,
      tone: "low",
    })
  })

  it("is out at the limit and never goes below zero or past 100%", () => {
    expect(creditMeter(50_000, 50_000)).toEqual({
      left: 0,
      percent: 100,
      tone: "out",
    })
    expect(creditMeter(52_000, 50_000)).toEqual({
      left: 0,
      percent: 100,
      tone: "out",
    })
  })

  it("treats a zero limit as out", () => {
    expect(creditMeter(0, 0).tone).toBe("out")
  })
})

describe("riskFor", () => {
  it("is not at risk without data", () => {
    expect(riskFor({})).toEqual({ level: "None", reasons: [] })
  })

  it("adds a reason for each warning sign", () => {
    expect(riskFor({ attendance: 74 }).reasons).toHaveLength(1)
    expect(riskFor({ attendance: 75 }).level).toBe("None")
    expect(riskFor({ average: 49 }).level).toBe("Medium")
    expect(riskFor({ average: 50 }).level).toBe("None")
    expect(riskFor({ overdue: 1 }).level).toBe("Medium")
    expect(riskFor({ overdue: 0 }).level).toBe("None")
  })

  it("is High with two or more reasons", () => {
    const r = riskFor({ attendance: 60, average: 40, overdue: 12_000 })
    expect(r.level).toBe("High")
    expect(r.reasons).toHaveLength(3)
    expect(r.reasons[0]).toMatch(/60%/)
  })
})
