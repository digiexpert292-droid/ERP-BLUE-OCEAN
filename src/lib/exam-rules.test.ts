import { describe, expect, it } from "vitest"
import {
  averageScore,
  awardFor,
  bestResults,
  type UnitResult,
} from "./exam-rules"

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

describe("bestResults", () => {
  const r = (over: object) => ({
    courseId: "c1",
    unit: "U1",
    unitNo: 1,
    assessment: "",
    coursework: 50,
    exam: 50,
    score: 50,
    grade: "Pass",
    credits: 15,
    passing: true,
    status: "Published" as const,
    published: true,
    attempt: 1,
    ...over,
  })

  it("keeps the best published result of each course and unit", () => {
    const out = bestResults([
      r({ passing: false, score: 30 }),
      r({ attempt: 2, score: 45 }),
      r({ attempt: 3, published: false, score: 99 }),
      r({ courseId: "c2", passing: false, score: 20 }),
    ])
    expect(out.map((x) => [x.courseId, x.attempt, x.score])).toEqual([
      ["c1", 2, 45],
      ["c2", 1, 20],
    ])
  })
})
