import { beforeEach, describe, expect, it } from "vitest"
import {
  categoryPercent,
  defaultQuizOptions,
  weightedTotal,
} from "@/lib/lms-rules"
import { campusToday } from "@/lib/time"
import type { Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import {
  lmsWorld,
  signInStudent,
  UNIT_1,
  type LmsWorld,
} from "@/test/lms-fixture"
import { saveAssignmentFor } from "./assignments"
import { saveAnswerFor, startAttemptFor, submitAttemptFor } from "./attempts"
import { gradebookFor, overrideEntryFor, saveCategoriesFor } from "./gradebook"
import { returnMarksFor, sendMarksFor } from "./marks"
import { saveQuestionFor } from "./questions"
import { saveQuizFor } from "./quizzes"
import { markSubmissionFor } from "./submissions"

describe("gradebook", () => {
  let world: LmsWorld
  let ayesha: { id: string; ctx: Context }

  beforeEach(async () => {
    world = await lmsWorld()
    ayesha = await signInStudent(world, 1)
  })

  const book = async () => (await gradebookFor(world.admin, world.batchId))!

  /** A published assignment with Ayesha's work marked. */
  async function markedAssignment(marks: number) {
    const r = await saveAssignmentFor(world.admin, {
      batchId: world.batchId,
      unit: UNIT_1,
      title: "Build a REST API",
      instructions: "",
      due: "2090-10-15",
      maxMarks: 50,
      rubricId: null,
      allowLate: false,
      latePenaltyPercent: 0,
      status: "Published",
    })
    if (!r.ok) throw new Error(r.error)
    const s = await prisma.submission.create({
      data: {
        tenantId: world.admin.tenantId,
        assignmentId: r.data.id,
        studentId: ayesha.id,
        fileKey: "submissions/report.pdf",
      },
    })
    expect(
      await markSubmissionFor(world.admin, { submissionId: s.id, marks }),
    ).toMatchObject({ ok: true })
    return r.data.id
  }

  it("fills the grade entry when a submission is marked", async () => {
    await markedAssignment(40)
    const b = await book()
    expect(b.categories.map((c) => [c.name, c.weight])).toEqual([
      ["Assignments", 40],
      ["Quizzes", 20],
      ["Unit marks", 40],
    ])
    expect(b.items).toMatchObject([{ title: "Build a REST API", max: 50 }])
    expect(b.scores[ayesha.id]).toEqual({ [b.items[0]!.id]: 40 })
    expect(b.totals[ayesha.id]).toBe(80)
  })

  it("takes the student's best quiz attempt", async () => {
    const ids: string[] = []
    for (const text of ["Is TCP reliable?", "Is IP routed?"]) {
      const q = await saveQuestionFor(world.admin, {
        courseId: world.computing,
        unit: UNIT_1,
        type: "Multiple choice",
        text,
        options: ["Yes", "No"],
        answer: 0,
        marks: 2,
        difficulty: "Easy",
      })
      if (!q.ok) throw new Error(q.error)
      ids.push(q.data.id)
    }
    const quiz = await saveQuizFor(world.admin, {
      batchId: world.batchId,
      title: "Networking basics",
      timeLimit: 15,
      maxAttempts: 2,
      opens: campusToday(),
      closes: "2099-12-31",
      shuffle: false,
      resultsImmediate: true,
      questionIds: ids,
      options: defaultQuizOptions,
      accommodations: [],
      intent: "submit",
    })
    if (!quiz.ok) throw new Error(quiz.error)

    async function attempt(right: number) {
      const a = await startAttemptFor(ayesha.ctx, {
        quizId: quiz.ok ? quiz.data.id : "",
      })
      if (!a.ok) throw new Error(a.error)
      for (const [i, questionId] of ids.entries())
        await saveAnswerFor(ayesha.ctx, {
          attemptId: a.data.id,
          questionId,
          response: i < right ? 0 : 1,
        })
      await submitAttemptFor(ayesha.ctx, { attemptId: a.data.id })
    }

    await attempt(1)
    let b = await book()
    expect(b.items).toMatchObject([{ title: "Networking basics", max: 4 }])
    expect(b.scores[ayesha.id]![b.items[0]!.id]).toBe(2)
    await attempt(2)
    b = await book()
    expect(b.scores[ayesha.id]![b.items[0]!.id]).toBe(4)
  })

  it("refuses weights that do not total 100", async () => {
    await markedAssignment(40)
    const [a, q, u] = (await book()).categories
    expect(
      await saveCategoriesFor(world.admin, {
        batchId: world.batchId,
        categories: [
          { id: a!.id, weight: 60 },
          { id: q!.id, weight: 30 },
          { id: u!.id, weight: 0 },
        ],
      }),
    ).toEqual({
      ok: false,
      error: "The weights add up to 90%; make them 100%.",
    })
    expect(
      await saveCategoriesFor(world.admin, {
        batchId: world.batchId,
        categories: [
          { id: a!.id, weight: 60 },
          { id: q!.id, weight: 30 },
          { id: u!.id, weight: 10 },
        ],
      }),
    ).toMatchObject({ ok: true })
  })

  it("needs a reason to override, and keeps the override when the source changes", async () => {
    await markedAssignment(40)
    const itemId = (await book()).items[0]!.id
    expect(
      await overrideEntryFor(world.admin, {
        itemId,
        studentId: ayesha.id,
        score: 45,
        reason: "",
      }),
    ).toMatchObject({ ok: false })
    expect(
      await overrideEntryFor(world.admin, {
        itemId,
        studentId: ayesha.id,
        score: 45,
        reason: "Re-marked after appeal",
      }),
    ).toMatchObject({ ok: true, data: { from: 40 } })

    const s = await prisma.submission.findFirstOrThrow({
      where: { studentId: ayesha.id },
    })
    await markSubmissionFor(world.admin, { submissionId: s.id, marks: 30 })
    const b = await book()
    expect(b.scores[ayesha.id]![itemId]).toBe(45)
    expect(b.overrides[ayesha.id]![itemId]).toBe("Re-marked after appeal")
  })

  it("adds approved unit marks and matches weightedTotal", async () => {
    await markedAssignment(40)
    const sent = await sendMarksFor(world.admin, {
      batchId: world.batchId,
      unit: UNIT_1,
      rows: [{ studentId: ayesha.id, score: 60, feedback: "" }],
    })
    if (!sent.ok) throw new Error(sent.error)
    const b = await book()
    expect(b.items.map((i) => i.title)).toEqual(["Build a REST API", UNIT_1])

    const percents = Object.fromEntries(
      b.categories.map((c) => [
        c.id,
        categoryPercent(
          b.items.filter((i) => i.categoryId === c.id),
          b.scores[ayesha.id]!,
        ),
      ]),
    )
    const expected = weightedTotal(b.categories, percents)
    // Assignments 80% × 40, unit marks 60% × 40; quizzes have no marks.
    expect(expected).toBe(70)
    expect(b.totals[ayesha.id]).toBe(expected)

    // Reopening the sheet takes it out of the gradebook until approved again.
    await returnMarksFor(world.admin, {
      sheetId: sent.data.id,
      note: "Check the unit marks again.",
    })
    expect((await book()).items).toHaveLength(1)
    await sendMarksFor(world.admin, {
      batchId: world.batchId,
      unit: UNIT_1,
      rows: [{ studentId: ayesha.id, score: 60, feedback: "" }],
    })
    expect((await book()).items).toHaveLength(2)
  })

  it("keeps students out of the gradebook", async () => {
    expect(await gradebookFor(ayesha.ctx, world.batchId)).toBeNull()
  })
})
