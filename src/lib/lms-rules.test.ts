import { describe, expect, it } from "vitest"
import {
  gradeFor,
  attemptQuestion,
  responseFits,
  questionError,
  questionFromCsv,
  afterLatePenalty,
  rubricMarks,
  drawFromPools,
  fileSize,
  latePenalty,
  lessonLock,
  markAnswer,
  moduleProgress,
  prerequisiteLoop,
  quizScore,
  rubricScore,
  weightedTotal,
  type Lesson,
  type Question,
  type Rubric,
} from "@/lib/lms-rules"

const lesson = (id: string, patch: Partial<Lesson> = {}): Lesson => ({
  id,
  courseId: "c",
  module: "Unit 1",
  title: `Lesson ${id}`,
  type: "Video",
  length: "10 min",
  published: true,
  completion: 0,
  ...patch,
})

describe("lessonLock", () => {
  const today = "2026-10-28"

  it("locks a lesson until its release date", () => {
    const l = lesson("a", { release: { kind: "On date", date: "2026-11-03" } })
    expect(lessonLock(l, [l], new Set(), today)).toEqual({
      locked: true,
      reason: "Opens on 3 Nov",
    })
  })

  it("locks a lesson until the previous one is done", () => {
    const a = lesson("a")
    const b = lesson("b", { release: { kind: "After previous" } })
    expect(lessonLock(b, [a, b], new Set(), today)).toEqual({
      locked: true,
      reason: "Finish “Lesson a” first",
    })
    expect(lessonLock(b, [a, b], new Set(["a"]), today).locked).toBe(false)
  })

  it("keeps a released lesson locked until its prerequisite is done", () => {
    const a = lesson("a")
    const b = lesson("b")
    const c = lesson("c", {
      release: { kind: "On date", date: "2026-10-01" },
      prerequisiteIds: ["a"],
    })
    expect(lessonLock(c, [a, b, c], new Set(["b"]), today)).toEqual({
      locked: true,
      reason: "Finish “Lesson a” first",
    })
    expect(lessonLock(c, [a, b, c], new Set(["a"]), today).locked).toBe(false)
  })
})

describe("moduleProgress", () => {
  it("counts done lessons per module", () => {
    const list = [lesson("a"), lesson("b"), lesson("c", { module: "Unit 2" })]
    expect(moduleProgress(list, new Set(["a"]))).toEqual([
      { module: "Unit 1", done: 1, total: 2, percent: 50 },
      { module: "Unit 2", done: 0, total: 1, percent: 0 },
    ])
  })
})

const q = (patch: Partial<Question>): Question => ({
  id: "q",
  courseId: "c",
  unit: "u",
  type: "Multiple choice",
  text: "?",
  marks: 2,
  difficulty: "Easy",
  ...patch,
})

describe("prerequisiteLoop", () => {
  const edges = new Map([
    ["b", ["a"]],
    ["c", ["b"]],
  ])

  it("allows a lesson to need earlier lessons", () => {
    expect(prerequisiteLoop("d", ["c", "a"], edges)).toBe(false)
    expect(prerequisiteLoop("c", ["a"], edges)).toBe(false)
  })

  it("finds a loop, direct or through other lessons", () => {
    expect(prerequisiteLoop("a", ["a"], edges)).toBe(true)
    expect(prerequisiteLoop("a", ["c"], edges)).toBe(true)
  })
})

describe("fileSize", () => {
  it("reads in KB below a megabyte and MB above", () => {
    expect(fileSize(200)).toBe("1 KB")
    expect(fileSize(820 * 1024)).toBe("820 KB")
    expect(fileSize(1.8 * 1024 * 1024)).toBe("1.8 MB")
  })
})

describe("markAnswer", () => {
  it("ignores case and spaces in fill-in answers", () => {
    const fill = q({ type: "Fill in the blank", accepted: ["Photosynthesis"] })
    expect(markAnswer(fill, "  photosynthesis ")).toEqual({
      marks: 2,
      auto: true,
    })
  })

  it("accepts numbers within the tolerance", () => {
    const num = q({ type: "Numeric", numeric: { value: 9.8, tolerance: 0.1 } })
    expect(markAnswer(num, "9.75").marks).toBe(2)
    expect(markAnswer(num, "9.5").marks).toBe(0)
  })

  it("gives nothing for a partly right multi-select", () => {
    const multi = q({ type: "Multi-select", answers: [0, 2] })
    expect(markAnswer(multi, [0]).marks).toBe(0)
    expect(markAnswer(multi, [2, 0]).marks).toBe(2)
  })

  it("gives part marks for matching", () => {
    const match = q({
      type: "Matching",
      marks: 4,
      pairs: [
        ["a", "1"],
        ["b", "2"],
        ["c", "3"],
        ["d", "4"],
      ],
    })
    expect(markAnswer(match, { a: "1", b: "2", c: "4", d: "3" }).marks).toBe(2)
  })

  it("gives part marks for an ordering with one swap", () => {
    const order = q({ type: "Ordering", marks: 4, order: ["a", "b", "c", "d"] })
    expect(markAnswer(order, ["a", "b", "d", "c"]).marks).toBe(2)
  })

  it("leaves essays for the trainer", () => {
    expect(markAnswer(q({ type: "Essay" }), "text")).toEqual({
      marks: 0,
      auto: false,
    })
  })
})

describe("quizScore", () => {
  const mcq = q({ type: "Multiple choice", options: ["a", "b"], answer: 0 })

  it("takes a share of the marks for a wrong answer", () => {
    expect(
      quizScore(
        [
          { q: mcq, r: 0 },
          { q: mcq, r: 1 },
        ],
        { negative: 0.25 },
      ).score,
    ).toBe(1.5)
  })

  it("never goes below zero", () => {
    expect(quizScore([{ q: mcq, r: 1 }], { negative: 0.25 }).score).toBe(0)
  })

  it("does not penalise unanswered questions", () => {
    expect(
      quizScore(
        [
          { q: mcq, r: 0 },
          { q: mcq, r: null },
        ],
        { negative: 0.25 },
      ),
    ).toEqual({ score: 2, max: 4, pendingManual: 0 })
  })
})

describe("drawFromPools", () => {
  const pools = [
    { id: "p1", questionIds: ["a", "b", "c", "d"], draw: 2 },
    { id: "p2", questionIds: ["e", "f", "g"], draw: 1 },
  ]

  it("draws the same questions for the same seed", () => {
    expect(drawFromPools(pools, "s1")).toEqual(drawFromPools(pools, "s1"))
  })

  it("draws the set number from each pool", () => {
    const out = drawFromPools(pools, "s2")
    expect(out).toHaveLength(3)
    expect(out.filter((id) => "abcd".includes(id))).toHaveLength(2)
  })

  it("can differ between students", () => {
    const seeds = ["s1", "s2", "s3", "s4", "s5", "s6"]
    const sets = new Set(seeds.map((s) => drawFromPools(pools, s).join()))
    expect(sets.size).toBeGreaterThan(1)
  })
})

describe("latePenalty", () => {
  const rule = { perDay: 10, max: 30 }
  it("charges per day late, capped", () => {
    expect(latePenalty("2026-10-20", "2026-10-23", rule)).toBe(30)
    expect(latePenalty("2026-10-20", "2026-10-21", rule)).toBe(10)
    expect(latePenalty("2026-10-20", "2026-10-26", rule)).toBe(30)
    expect(latePenalty("2026-10-20", "2026-10-20", rule)).toBe(0)
  })
})

describe("rubricScore", () => {
  it("adds the chosen level points", () => {
    const rubric: Rubric = {
      id: "r",
      title: "Report",
      criteria: [
        {
          id: "c1",
          name: "Structure",
          levels: [
            { label: "Weak", points: 1 },
            { label: "Good", points: 3 },
          ],
        },
        {
          id: "c2",
          name: "Evidence",
          levels: [
            { label: "Weak", points: 2 },
            { label: "Good", points: 5 },
          ],
        },
      ],
    }
    expect(rubricScore(rubric, { c1: 1, c2: 0 })).toEqual({ score: 5, max: 8 })
  })
})

describe("weightedTotal", () => {
  const cats = [
    { id: "a", weight: 60 },
    { id: "b", weight: 40 },
  ]
  it("leaves out categories without marks", () => {
    expect(weightedTotal(cats, { a: 80 })).toBe(80)
  })
  it("weights the categories that have marks", () => {
    expect(weightedTotal(cats, { a: 80, b: 50 })).toBe(68)
  })
  it("is null when nothing is marked", () => {
    expect(weightedTotal(cats, {})).toBeNull()
  })
})

describe("afterLatePenalty", () => {
  it("takes the percent off late work only, never below 0", () => {
    expect(afterLatePenalty(50, true, 10)).toBe(45)
    expect(afterLatePenalty(50, false, 10)).toBe(50)
    expect(afterLatePenalty(7, true, 15)).toBe(6)
    expect(afterLatePenalty(50, true, 100)).toBe(0)
  })
})

describe("rubricMarks", () => {
  const rubric = {
    id: "r",
    title: "R",
    criteria: [
      {
        id: "a",
        name: "A",
        levels: [
          { label: "Low", points: 0 },
          { label: "High", points: 4 },
        ],
      },
      {
        id: "b",
        name: "B",
        levels: [
          { label: "Low", points: 0 },
          { label: "High", points: 6 },
        ],
      },
    ],
  }
  it("scales the points picked to the assignment's marks", () => {
    expect(rubricMarks(rubric, { a: 1, b: 1 }, 50)).toBe(50)
    expect(rubricMarks(rubric, { a: 1, b: 0 }, 50)).toBe(20)
  })
})

describe("questionError", () => {
  const base = {
    id: "",
    courseId: "c",
    unit: "U1",
    text: "Pick the right one.",
    marks: 1,
    difficulty: "Easy" as const,
  }
  it("checks each type's answer", () => {
    expect(
      questionError({
        ...base,
        type: "Multiple choice",
        options: ["a", "b"],
        answer: 2,
      }),
    ).toBe("Mark one of the options as the right answer.")
    expect(
      questionError({
        ...base,
        type: "Multi-select",
        options: ["a", "b", "c"],
        answers: [0, 2],
      }),
    ).toBeNull()
    expect(questionError({ ...base, type: "Ordering", order: ["only"] })).toBe(
      "Give at least two items in order.",
    )
    expect(questionError({ ...base, type: "Essay" })).toBeNull()
    expect(questionError({ ...base, type: "Essay", marks: 0 })).not.toBeNull()
  })
})

describe("questionFromCsv", () => {
  it("reads option numbers from 1 and reports a bad row", () => {
    const ok = questionFromCsv(
      ["Multi-select", "U1", "Which are even?", "1|2|4", "2|3", "2", "Hard"],
      "c",
    )
    expect(ok).toMatchObject({
      question: { answers: [1, 2], marks: 2, difficulty: "Hard" },
    })
    expect(
      questionFromCsv(["Riddle", "U1", "What am I?", "", "", "", ""], "c"),
    ).toEqual({ error: "Unknown type “Riddle”." })
  })
})

describe("attemptQuestion", () => {
  const base: Question = {
    id: "q",
    courseId: "c",
    unit: "U1",
    type: "Matching",
    text: "Match the layers",
    pairs: [
      ["IP", "Network"],
      ["TCP", "Transport"],
      ["HTTP", "Application"],
    ],
    marks: 3,
    difficulty: "Easy",
  }

  it("leaves out the answer key", () => {
    expect(attemptQuestion(base)).toEqual({
      id: "q",
      type: "Matching",
      text: "Match the layers",
      unit: "U1",
      marks: 3,
      lefts: ["IP", "TCP", "HTTP"],
      rights: ["Application", "Network", "Transport"],
    })
    const mcq = attemptQuestion({
      ...base,
      type: "Multiple choice",
      pairs: undefined,
      options: ["A", "B"],
      answer: 1,
    })
    expect(mcq).not.toHaveProperty("answer")
    expect(mcq.options).toEqual(["A", "B"])
  })
})

describe("responseFits", () => {
  const q = (patch: Partial<Question>): Question => ({
    id: "q",
    courseId: "c",
    unit: "U1",
    type: "Multiple choice",
    text: "?",
    options: ["A", "B"],
    marks: 1,
    difficulty: "Easy",
    ...patch,
  })

  it("takes only the shape the question type answers with", () => {
    expect(responseFits(q({}), 1)).toBe(true)
    expect(responseFits(q({}), 2)).toBe(false)
    expect(responseFits(q({}), "A")).toBe(false)
    expect(responseFits(q({ type: "Multi-select" }), [0, 1])).toBe(true)
    expect(
      responseFits(q({ type: "Ordering", order: ["b", "a"] }), ["a", "b"]),
    ).toBe(true)
    expect(
      responseFits(q({ type: "Ordering", order: ["b", "a"] }), ["a", "c"]),
    ).toBe(false)
    expect(
      responseFits(q({ type: "Matching", pairs: [["x", "1"]] }), { y: "1" }),
    ).toBe(false)
    expect(responseFits(q({ type: "Short answer" }), "text")).toBe(true)
    expect(responseFits(q({}), null)).toBe(true)
  })
})

describe("gradeFor", () => {
  it("uses the Pearson bands of the old marks sheet", () => {
    // Old sheet: ≥80 Distinction, ≥65 Merit, ≥50 Pass, else Refer.
    const old = (s: number) =>
      s >= 80 ? "Distinction" : s >= 65 ? "Merit" : s >= 50 ? "Pass" : "Refer"
    for (let s = 0; s <= 100; s++) expect(gradeFor(s)).toBe(old(s))
  })
})
