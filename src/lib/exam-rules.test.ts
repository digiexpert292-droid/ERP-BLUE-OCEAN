import { describe, expect, it } from "vitest"
import { averageScore, awardFor, type UnitResult } from "./exam-rules"

const unit = (score: number, p: Partial<UnitResult> = {}): UnitResult => ({
  unit: `Unit ${score}`,
  unitNo: 1,
  credits: 15,
  assessment: "Coursework + exam",
  coursework: null,
  exam: null,
  score,
  grade: score >= 50 ? "Pass" : "Refer",
  passing: score >= 50,
  status: "Published",
  published: true,
  ...p,
})

describe("exam rules", () => {
  it("averages published scores by credits", () => {
    expect(
      averageScore([
        unit(80, { credits: 30 }),
        unit(50, { credits: 15 }),
        unit(10, { published: false, status: "Approved" }),
      ]),
    ).toBe(70)
    expect(averageScore([])).toBeNull()
  })

  it("gives no award until every unit is passed and published", () => {
    const two = [unit(85), unit(81)]
    expect(awardFor(two, 3)).toMatchObject({
      complete: false,
      passedUnits: 2,
      award: null,
    })
    expect(awardFor([...two, unit(90, { published: false })], 3).complete).toBe(
      false,
    )
    expect(awardFor([...two, unit(40)], 3).complete).toBe(false)
  })

  it("awards the band of the credit-weighted average", () => {
    expect(awardFor([unit(85), unit(81), unit(60)], 3)).toMatchObject({
      complete: true,
      creditsEarned: 45,
      average: 75,
      award: "Merit",
    })
  })
})
