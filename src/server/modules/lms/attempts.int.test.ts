import { beforeEach, describe, expect, it } from "vitest"
import {
  defaultQuizOptions,
  quizScore,
  type Question,
  type QuizOptions,
} from "@/lib/lms-rules"
import { campusToday } from "@/lib/time"
import { prisma } from "@/server/db/prisma"
import {
  lmsWorld,
  signInStudent,
  UNIT_1,
  type LmsWorld,
} from "@/test/lms-fixture"
import type { Context } from "@/server/context/context"
import {
  markShortAnswerFor,
  myQuiz,
  myQuizzes,
  quizResults,
  recordTabSwitchFor,
  saveAnswerFor,
  startAttemptFor,
  submitAttemptFor,
} from "./attempts"
import { questionFromDb, saveQuestionFor } from "./questions"
import { saveQuizFor } from "./quizzes"

describe("quiz attempts", () => {
  let world: LmsWorld
  let student: { id: string; ctx: Context }
  let mcqs: string[]
  let written: string

  async function question(patch: Partial<Question>) {
    const r = await saveQuestionFor(world.admin, {
      courseId: world.computing,
      unit: UNIT_1,
      type: "Multiple choice",
      text: "Is TCP reliable?",
      options: ["Yes", "No"],
      answer: 0,
      marks: 2,
      difficulty: "Easy",
      ...patch,
    })
    if (!r.ok) throw new Error(r.error)
    return r.data.id
  }

  async function publish(
    patch: Record<string, unknown> = {},
    options: Partial<QuizOptions> = {},
  ) {
    const r = await saveQuizFor(world.admin, {
      batchId: world.batchId,
      title: "Networking basics",
      timeLimit: 15,
      maxAttempts: 1,
      opens: campusToday(),
      closes: "2099-12-31",
      shuffle: false,
      resultsImmediate: true,
      questionIds: [...mcqs, written],
      options: { ...defaultQuizOptions, ...options },
      accommodations: [],
      intent: "submit",
      ...patch,
    })
    if (!r.ok) throw new Error(r.error)
    return r.data.id
  }

  async function start(quizId: string) {
    const r = await startAttemptFor(student.ctx, { quizId })
    if (!r.ok) throw new Error(r.error)
    return r.data.id
  }

  const answer = (attemptId: string, questionId: string, response: unknown) =>
    saveAnswerFor(student.ctx, { attemptId, questionId, response, seconds: 20 })

  beforeEach(async () => {
    world = await lmsWorld()
    student = await signInStudent(world, 1)
    mcqs = [
      await question({ text: "Is TCP reliable?" }),
      await question({ text: "Is UDP reliable?", answer: 1 }),
      await question({ text: "Is IP routed?" }),
    ]
    written = await question({
      type: "Short answer",
      text: "Explain a three-way handshake.",
      options: undefined,
      answer: undefined,
      marks: 5,
    })
  })

  it("gives two starts at once one attempt, without the answer key", async () => {
    const quizId = await publish()
    const [a, b] = await Promise.all([
      startAttemptFor(student.ctx, { quizId }),
      startAttemptFor(student.ctx, { quizId }),
    ])
    expect(a).toMatchObject({ ok: true })
    expect(b).toMatchObject({ ok: true })
    expect(a.ok && b.ok && a.data.id === b.data.id).toBe(true)
    expect(await prisma.quizAttempt.count({ where: { quizId } })).toBe(1)

    const view = await myQuiz(student.ctx, quizId)
    expect(view?.current?.questions).toHaveLength(4)
    for (const q of view!.current!.questions)
      expect(q).not.toHaveProperty("answer")
  })

  it("refuses a third start when two attempts are allowed", async () => {
    const quizId = await publish({ maxAttempts: 2 })
    for (let i = 0; i < 2; i++) {
      const attemptId = await start(quizId)
      expect(await submitAttemptFor(student.ctx, { attemptId })).toMatchObject({
        ok: true,
      })
    }
    expect(await startAttemptFor(student.ctx, { quizId })).toEqual({
      ok: false,
      error: "You have used all 2 attempts.",
    })
  })

  it("refuses an answer after the deadline", async () => {
    const quizId = await publish()
    const attemptId = await start(quizId)
    expect(await answer(attemptId, mcqs[0]!, 0)).toMatchObject({ ok: true })
    expect(await answer(attemptId, mcqs[0]!, "B")).toMatchObject({
      ok: false,
      error: "This answer does not fit the question.",
    })
    await prisma.quizAttempt.update({
      where: { id: attemptId },
      data: { deadlineAt: new Date(Date.now() - 60_000) },
    })
    expect(await answer(attemptId, mcqs[1]!, 1)).toEqual({
      ok: false,
      error: "Time is up; this answer was not saved.",
    })
  })

  it("closes and scores an overdue attempt on read", async () => {
    const quizId = await publish()
    const attemptId = await start(quizId)
    await answer(attemptId, mcqs[0]!, 0)
    await answer(attemptId, mcqs[1]!, 1)
    const deadline = new Date(Date.now() - 60_000)
    await prisma.quizAttempt.update({
      where: { id: attemptId },
      data: { deadlineAt: deadline },
    })

    const [row] = await myQuizzes(student.ctx)
    expect(row).toMatchObject({ inProgress: false, score: 4, max: 11 })
    const saved = await prisma.quizAttempt.findUniqueOrThrow({
      where: { id: attemptId },
    })
    expect(saved.submittedAt).toEqual(deadline)
    expect(Number(saved.score)).toBe(4)
  })

  it("scores as quizScore does, with negative marking", async () => {
    const quizId = await publish({}, { negative: 0.25 })
    const attemptId = await start(quizId)
    // Right, wrong, unanswered.
    await answer(attemptId, mcqs[0]!, 0)
    await answer(attemptId, mcqs[1]!, 0)
    expect(await submitAttemptFor(student.ctx, { attemptId })).toMatchObject({
      ok: true,
    })

    const bank = await prisma.question.findMany({ where: { id: { in: mcqs } } })
    const q = (id: string) => questionFromDb(bank.find((b) => b.id === id)!)
    const expected = quizScore(
      [
        { q: q(mcqs[0]!), r: 0 },
        { q: q(mcqs[1]!), r: 0 },
        { q: q(mcqs[2]!), r: null },
      ],
      { negative: 0.25 },
    ).score
    expect(expected).toBe(1.5)
    const view = await myQuiz(student.ctx, quizId)
    expect(view?.results[0]).toMatchObject({ score: 1.5, max: 11 })
    expect(view?.results[0]?.review?.map((r) => r.state)).toEqual([
      "Right",
      "Wrong",
      "Not answered",
      "Not answered",
    ])
  })

  it("raises the score when a written answer is marked", async () => {
    const quizId = await publish({}, { lockdown: true })
    const attemptId = await start(quizId)
    await answer(attemptId, mcqs[0]!, 0)
    await answer(attemptId, written, "SYN, SYN-ACK, ACK")
    await recordTabSwitchFor(student.ctx, { attemptId })
    await submitAttemptFor(student.ctx, { attemptId })

    let results = await quizResults(world.admin, quizId)
    expect(results?.attempts[0]).toMatchObject({
      score: 2,
      pendingManual: 1,
      tabSwitches: 1,
    })
    expect(results?.events).toHaveLength(1)
    expect(results?.toMark[0]).toMatchObject({ answer: "SYN, SYN-ACK, ACK" })

    expect(
      await markShortAnswerFor(world.admin, {
        attemptId,
        questionId: written,
        marks: 6,
      }),
    ).toMatchObject({ ok: false, error: "This question is out of 5." })
    expect(
      await markShortAnswerFor(world.admin, {
        attemptId,
        questionId: written,
        marks: 4.5,
      }),
    ).toMatchObject({ ok: true, data: { score: 6.5 } })

    results = await quizResults(world.admin, quizId)
    expect(results?.attempts[0]).toMatchObject({ score: 6.5, pendingManual: 0 })
    expect(results?.items[0]).toMatchObject({
      correctPercent: 100,
      averageSeconds: 20,
    })
  })

  it("keeps students out of other batches' quizzes and closed windows", async () => {
    const quizId = await publish({ opens: "2099-12-01" })
    expect(await startAttemptFor(student.ctx, { quizId })).toEqual({
      ok: false,
      error: "This quiz is not open now.",
    })
    const other = await signInStudent(world, 2, world.otherBatchId)
    expect(await startAttemptFor(other.ctx, { quizId })).toEqual({
      ok: false,
      error: "This quiz is not open to you.",
    })
    expect(await myQuiz(other.ctx, quizId)).toBeNull()
  })
})
