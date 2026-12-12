import { describe, expect, it } from "vitest"
import {
  defaultBadges,
  badgesEarned,
  coverage,
  expectedShare,
  leaderboard,
  pathProgress,
  pointsFor,
  streak,
  surveySummary,
  threadStatus,
  type Badge,
  type SurveyQuestion,
  type SurveyResponse,
} from "@/lib/engagement-rules"

describe("pointsFor", () => {
  it("adds the value of each activity", () => {
    expect(
      pointsFor([
        { kind: "lesson", at: "2026-10-27" },
        { kind: "quiz", at: "2026-10-27" },
        { kind: "post", at: "2026-10-28" },
      ]),
    ).toBe(35)
  })
})

describe("badgesEarned", () => {
  const badges: Badge[] = [
    {
      id: "b1",
      name: "Starter",
      description: "",
      rule: { kind: "lesson", atLeast: 3 },
    },
    {
      id: "b2",
      name: "Centurion",
      description: "",
      rule: { kind: "points", atLeast: 100 },
    },
    {
      id: "b3",
      name: "On fire",
      description: "",
      rule: { kind: "streak", atLeast: 5 },
    },
  ]
  it("returns the badges whose rule is met", () => {
    expect(
      badgesEarned(badges, { counts: { lesson: 4 }, points: 80, streak: 5 }),
    ).toEqual(["b1", "b3"])
  })
})

describe("streak", () => {
  it("counts consecutive days ending today", () => {
    expect(
      streak(["2026-10-26", "2026-10-27", "2026-10-28"], "2026-10-28"),
    ).toEqual({ days: 3, alive: true })
  })

  it("restarts after a missed day", () => {
    expect(streak(["2026-10-26", "2026-10-28"], "2026-10-28")).toEqual({
      days: 1,
      alive: true,
    })
  })

  it("stays alive when the last activity was yesterday", () => {
    expect(streak(["2026-10-26", "2026-10-27"], "2026-10-28")).toEqual({
      days: 2,
      alive: true,
    })
  })

  it("is broken after a full day without activity", () => {
    expect(streak(["2026-10-25"], "2026-10-28")).toEqual({
      days: 0,
      alive: false,
    })
  })
})

describe("leaderboard", () => {
  const rows = [
    { id: "a", name: "Ali", points: 90 },
    { id: "b", name: "Bina", points: 120 },
    { id: "c", name: "Chand", points: 90 },
    { id: "d", name: "Dua", points: 150 },
  ]

  it("hides students who opted out and ranks the rest", () => {
    const out = leaderboard(rows, new Set(["d"]), "a")
    expect(out.map((r) => [r.name, r.rank])).toEqual([
      ["Bina", 1],
      ["Ali", 2],
      ["Chand", 2],
    ])
    expect(out.find((r) => r.id === "a")!.isYou).toBe(true)
  })

  it("still shows an opted-out student to themselves", () => {
    const out = leaderboard(rows, new Set(["d"]), "d")
    expect(out.find((r) => r.id === "d")).toMatchObject({
      rank: 1,
      isYou: true,
    })
  })
})

describe("pathProgress", () => {
  const path = {
    courses: [
      { courseId: "c1", required: true },
      { courseId: "c2", required: true },
      { courseId: "c3", required: false },
    ],
  }
  it("gives the certificate when every required course is done", () => {
    expect(pathProgress(path, new Set(["c1", "c2"]))).toEqual({
      done: 2,
      required: 2,
      requiredDone: 2,
      percent: 67,
      certificate: true,
    })
  })
  it("holds the certificate while a required course is missing", () => {
    expect(pathProgress(path, new Set(["c1", "c3"])).certificate).toBe(false)
  })
})

describe("coverage", () => {
  it("is the share of topics taught", () => {
    expect(coverage(["a", "b", "c", "d"], new Set(["a", "b"]))).toEqual({
      taught: 2,
      total: 4,
      percent: 50,
    })
  })
})

describe("surveySummary", () => {
  const questions: SurveyQuestion[] = [
    { id: "q1", kind: "rating", text: "Overall" },
    {
      id: "q2",
      kind: "choice",
      text: "Pace",
      options: ["Slow", "Right", "Fast"],
    },
    { id: "q3", kind: "text", text: "Comments" },
  ]
  const responses: SurveyResponse[] = [
    {
      respondentId: "s1",
      respondentName: "Ali",
      answers: { q1: 4, q2: "Right", q3: "Good" },
    },
    {
      respondentId: "s2",
      respondentName: "Bina",
      answers: { q1: 5, q2: "Fast" },
    },
  ]

  it("averages ratings and counts choices", () => {
    const out = surveySummary(questions, responses, false)
    expect(out[0]).toEqual({ questionId: "q1", average: 4.5 })
    expect(out[1]!.counts).toEqual({ Slow: 0, Right: 1, Fast: 1 })
    expect(out[2]!.comments).toEqual([{ text: "Good", by: "Ali" }])
  })

  it("never names anyone in an anonymous survey", () => {
    const out = surveySummary(questions, responses, true)
    expect(out[2]!.comments).toEqual([{ text: "Good" }])
    expect(JSON.stringify(out)).not.toContain("Ali")
  })
})

describe("threadStatus", () => {
  it("prefers hidden, then answered", () => {
    expect(threadStatus({ hidden: false, acceptedPostId: "p" })).toBe(
      "Answered",
    )
    expect(threadStatus({ hidden: true, acceptedPostId: "p" })).toBe("Hidden")
    expect(threadStatus({ hidden: false })).toBe("Open")
  })
})

describe("expectedShare", () => {
  it("is the share of the term already passed, 0–100", () => {
    expect(expectedShare("2026-09-01", "2026-12-31", "2026-10-31")).toBe(50)
    expect(expectedShare("2026-09-01", "2026-12-31", "2026-08-01")).toBe(0)
    expect(expectedShare("2026-09-01", "2026-12-31", "2027-02-01")).toBe(100)
  })
})

describe("defaultBadges", () => {
  it("has six badges with unique ids", () => {
    expect(defaultBadges).toHaveLength(6)
    expect(new Set(defaultBadges.map((b) => b.id)).size).toBe(6)
  })
})
