import { beforeEach, describe, expect, it } from "vitest"
import { defaultQuizOptions } from "@/lib/lms-rules"
import { addDays, campusInstant, campusToday } from "@/lib/time"
import type { Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import {
  lmsWorld,
  signInStudent,
  signInTrainer,
  UNIT_1,
  type LmsWorld,
} from "@/test/lms-fixture"
import { saveAssignmentFor, setAssignmentStatusFor } from "./assignments"
import { gradebookFor, gradebooks, overrideEntryFor } from "./gradebook"
import {
  approvedSheets,
  approveMarksFor,
  markSheet,
  marksApprovals,
  markSheets,
  returnMarksFor,
  saveMarksFor,
  sendMarksFor,
} from "./marks"
import { saveQuestionFor } from "./questions"
import {
  approveQuizFor,
  closeQuizFor,
  getQuiz,
  saveQuizFor,
  submitForApprovalFor,
} from "./quizzes"
import { markSubmissionFor } from "./submissions"

// Marks and work that must not get lost or count wrongly.

const today = campusToday()
const day = (n: number) => new Date(`${addDays(today, n)}T00:00:00Z`)

function must<T>(r: { ok: true; data: T } | { ok: false; error: string }): T {
  if (!r.ok) throw new Error(r.error)
  return r.data
}

describe("marks are kept", () => {
  let world: LmsWorld
  let trainer: Context
  let s1: string
  let s2: string

  beforeEach(async () => {
    world = await lmsWorld()
    s1 = (await signInStudent(world, 1)).id
    s2 = (await signInStudent(world, 2)).id
    trainer = await signInTrainer(world)
    await prisma.batch.updateMany({
      data: { startDate: day(-60), endDate: day(200) },
    })
    await prisma.enrolment.updateMany({ data: { enrolledOn: day(-50) } })
  })

  const sheet = (
    a: number | null,
    b: number | null,
    feedback: [string, string] = ["", ""],
  ) => ({
    batchId: world.batchId,
    unit: UNIT_1,
    rows: [
      { studentId: s1, score: a, feedback: feedback[0] },
      { studentId: s2, score: b, feedback: feedback[1] },
    ],
  })
  const key = () => ({ batchId: world.batchId, unit: UNIT_1 })

  const assignment = (patch: Record<string, unknown> = {}) =>
    saveAssignmentFor(trainer, {
      batchId: world.batchId,
      unit: UNIT_1,
      title: "Essay one",
      instructions: "",
      due: addDays(today, 2),
      maxMarks: 100,
      rubricId: null,
      allowLate: true,
      latePenaltyPercent: 20,
      status: "Published",
      ...patch,
    })
  const handIn = (
    assignmentId: string,
    studentId: string,
    at: Date,
    late = false,
  ) =>
    prisma.submission.create({
      data: {
        tenantId: world.admin.tenantId,
        assignmentId,
        studentId,
        fileKey: `x/${studentId}.pdf`,
        submittedAt: at,
        isLate: late,
      },
    })

  it("reopens approved marks and keeps a mark changed by hand", async () => {
    const { id } = must(await sendMarksFor(trainer, sheet(60, 70)))
    must(await approveMarksFor(world.admin, { sheetId: id }))
    expect(await approvedSheets(trainer)).toEqual([])
    expect(await approvedSheets(world.admin)).toMatchObject([
      { id, unit: UNIT_1, batch: "C1", by: "Usman Tariq" },
    ])
    const item = (await gradebookFor(trainer, world.batchId))!.items[0]!
    must(
      await overrideEntryFor(trainer, {
        itemId: item.id,
        studentId: s1,
        score: 88,
        reason: "Re-marked after appeal",
      }),
    )

    must(
      await returnMarksFor(world.admin, { sheetId: id, note: "Check again" }),
    )
    // Out of the gradebook while it is open, like before.
    expect((await gradebookFor(trainer, world.batchId))!.items).toEqual([])
    must(await sendMarksFor(trainer, sheet(61, 75)))
    must(await approveMarksFor(world.admin, { sheetId: id }))
    const book = (await gradebookFor(trainer, world.batchId))!
    expect(book.items).toHaveLength(1)
    const itemId = book.items[0]!.id
    expect(book.scores[s1]![itemId]).toBe(88)
    expect(book.overrides[s1]![itemId]).toBe("Re-marked after appeal")
    expect(book.scores[s2]![itemId]).toBe(75)
  })

  it("keeps feedback without a mark, and marks of a student who left", async () => {
    must(await saveMarksFor(trainer, sheet(null, 55, ["See me first", ""])))
    const saved = (await markSheet(trainer, key()))!
    expect(saved.rows).toMatchObject([
      { score: null, feedback: "See me first" },
      { score: 55 },
    ])
    expect(saved.rows[0]!.grade).toBeUndefined()

    await prisma.enrolment.updateMany({
      where: { studentId: s2 },
      data: { status: "CANCELLED" },
    })
    must(
      await sendMarksFor(trainer, {
        ...key(),
        rows: [{ studentId: s1, score: 64, feedback: "" }],
      }),
    )
    expect(
      await prisma.unitMark.findFirst({ where: { studentId: s2 } }),
    ).toMatchObject({ score: 55 })
    // The coordinator reviews only who is still here.
    expect((await marksApprovals(world.admin))[0]!.rows).toHaveLength(1)
  })

  it("counts work never handed in as 0 only once the assignment is closed", async () => {
    const { id } = must(await assignment())
    const s = await handIn(id, s1, new Date())
    must(await markSubmissionFor(trainer, { submissionId: s.id, marks: 80 }))
    let book = (await gradebookFor(trainer, world.batchId))!
    const itemId = book.items[0]!.id
    expect(book.scores[s2]![itemId]).toBeUndefined()
    expect(book.totals[s2]).toBeNull()

    must(await setAssignmentStatusFor(trainer, { id, status: "Closed" }))
    book = (await gradebookFor(trainer, world.batchId))!
    expect(book.scores[s2]![itemId]).toBe(0)
    expect(book.missing[s2]).toEqual({ [itemId]: true })
    expect(book.totals[s2]).toBe(0)
    expect(book.missing[s1]).toEqual({})
    expect(book.totals[s1]).toBe(80)

    // Someone who joined after it was due did not miss it.
    await prisma.assignment.update({ where: { id }, data: { dueAt: day(-10) } })
    await prisma.enrolment.updateMany({
      where: { studentId: s2 },
      data: { enrolledOn: day(-5) },
    })
    book = (await gradebookFor(trainer, world.batchId))!
    expect(book.totals[s2]).toBeNull()
  })

  it("does not count handed-in work that waits for marks as missing", async () => {
    const { id } = must(await assignment())
    await handIn(id, s1, new Date())
    must(await setAssignmentStatusFor(trainer, { id, status: "Closed" }))
    const book = (await gradebookFor(trainer, world.batchId))!
    expect(book.scores[s1]).toEqual({})
    expect(Object.keys(book.missing[s2]!)).toHaveLength(1)
  })

  it("keeps a finished batch's gradebook and marks on the lists, last", async () => {
    must(await saveMarksFor(trainer, sheet(50, 60)))
    await prisma.batch.update({
      where: { id: world.batchId },
      data: { status: "COMPLETED" },
    })
    const sheets = await markSheets(trainer)
    expect(sheets[0]).toMatchObject({ batch: "C1", finished: true })
    expect((await gradebooks(trainer))[0]).toMatchObject({
      batchCode: "C1",
      finished: true,
    })
    const all = await gradebooks(world.admin)
    expect(all.map((b) => b.batchCode)).toEqual(["B1", "C1"])
  })

  it("takes the late penalty off when the due date moves past the hand-in", async () => {
    const due = addDays(today, -3)
    const { id } = must(await assignment())
    await prisma.assignment.update({
      where: { id },
      data: { dueAt: campusInstant(due, "23:59") },
    })
    const s = await handIn(id, s1, day(-1), true)
    must(await markSubmissionFor(trainer, { submissionId: s.id, marks: 75 }))
    const row = () =>
      prisma.submission.findUniqueOrThrow({ where: { id: s.id } })
    expect(await row()).toMatchObject({ marks: 60, isLate: true })

    must(await assignment({ id, due: today }))
    expect(await row()).toMatchObject({ marks: 75, isLate: false })
    const book = (await gradebookFor(trainer, world.batchId))!
    expect(book.scores[s1]![book.items[0]!.id]).toBe(75)

    must(await assignment({ id, due, latePenaltyPercent: 40 }))
    expect(await row()).toMatchObject({ marks: 45, isLate: true })
    // Refusing late work from now on leaves the penalty as it was.
    must(await assignment({ id, due, allowLate: false }))
    expect(await row()).toMatchObject({ marks: 45 })
  })

  it("refuses to publish an assignment whose due date has passed", async () => {
    const { id } = must(await assignment({ status: "Draft" }))
    await prisma.assignment.update({ where: { id }, data: { dueAt: day(-1) } })
    expect(
      await setAssignmentStatusFor(trainer, { id, status: "Published" }),
    ).toMatchObject({ ok: false, error: /due date has passed/ })
    expect(await assignment({ id, due: addDays(today, -1) })).toMatchObject({
      ok: false,
      fieldErrors: { due: expect.anything() },
    })
    must(await assignment({ id, due: addDays(today, 1) }))
    // Reopening a closed one after its due date still works.
    must(await setAssignmentStatusFor(trainer, { id, status: "Closed" }))
    await prisma.assignment.update({ where: { id }, data: { dueAt: day(-1) } })
    must(await setAssignmentStatusFor(trainer, { id, status: "Published" }))
  })

  async function quiz(ctx: Context, patch: Record<string, unknown> = {}) {
    const q = must(
      await saveQuestionFor(world.admin, {
        courseId: world.computing,
        unit: UNIT_1,
        type: "Multiple choice",
        text: `Is TCP reliable? ${Math.random()}`,
        options: ["Yes", "No"],
        answer: 0,
        marks: 10,
        difficulty: "Easy",
      }),
    ).id
    return saveQuizFor(ctx, {
      batchId: world.batchId,
      title: "Quiz one",
      timeLimit: 15,
      maxAttempts: 2,
      opens: addDays(today, -3),
      closes: addDays(today, 5),
      shuffle: false,
      resultsImmediate: true,
      questionIds: [q],
      options: defaultQuizOptions,
      accommodations: [],
      intent: "submit",
      ...patch,
    })
  }

  it("refuses to publish, send or approve a quiz past its closing date", async () => {
    const closes = addDays(today, -1)
    for (const ctx of [trainer, world.admin])
      expect(await quiz(ctx, { closes })).toMatchObject({
        ok: false,
        fieldErrors: { closes: expect.anything() },
      })
    const draft = must(await quiz(trainer, { closes, intent: "draft" })).id
    expect(await submitForApprovalFor(trainer, { id: draft })).toMatchObject({
      ok: false,
      error: /closing date has passed/,
    })
    const waiting = must(await quiz(trainer)).id
    await prisma.quiz.update({
      where: { id: waiting },
      data: { closesAt: day(-1) },
    })
    expect(await approveQuizFor(world.admin, { id: waiting })).toMatchObject({
      ok: false,
      error: /closing date has passed/,
    })
  })

  it("shows the best quiz attempt, as the gradebook counts it", async () => {
    const { id } = must(await quiz(world.admin))
    const { questionId } = await prisma.quizQuestion.findFirstOrThrow({
      where: { quizId: id },
    })
    for (const [attemptNo, score] of [
      [1, 10],
      [2, 0],
    ] as const)
      await prisma.quizAttempt.create({
        data: {
          tenantId: world.admin.tenantId,
          quizId: id,
          studentId: s1,
          attemptNo,
          score,
          deadlineAt: new Date(),
          submittedAt: new Date(),
          questionIds: [questionId],
        },
      })
    const roster = (await getQuiz(trainer, id))!.roster
    expect(roster).toMatchObject([
      { studentId: s1, attempts: 2, score: 10, max: 10 },
      { studentId: s2, attempts: 0 },
    ])
    must(await closeQuizFor(trainer, { id }))
    const book = (await gradebookFor(trainer, world.batchId))!
    const itemId = book.items[0]!.id
    expect(book.scores[s1]![itemId]).toBe(10)
    expect(book.missing[s2]).toEqual({ [itemId]: true })
  })
})
