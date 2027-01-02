import { beforeEach, describe, expect, it } from "vitest"
import { prisma } from "@/server/db/prisma"
import {
  lmsWorld,
  signInStudent,
  UNIT_1,
  type LmsWorld,
} from "@/test/lms-fixture"
import {
  courseQuizzes,
  saveLessonFor,
  saveLessonRuleFor,
  setLessonPublishedFor,
} from "./content"
import { courseForStudent, setLessonDoneFor } from "./learning"

// "Counts as done when: Quiz passed".

describe("lesson finished by a quiz", () => {
  let world: LmsWorld
  let student: Awaited<ReturnType<typeof signInStudent>>
  let lessonId: string

  const rule = (patch: Record<string, unknown> = {}) =>
    saveLessonRuleFor(world.admin, {
      lessonId,
      release: "Immediately",
      completeWhen: "Quiz passed",
      ...patch,
    })
  const quizOn = async (batchId: string, title: string) => {
    const question = await prisma.question.create({
      data: {
        tenantId: world.admin.tenantId,
        courseId: batchId === world.batchId ? world.computing : world.business,
        unit: UNIT_1,
        type: "MULTIPLE_CHOICE",
        text: "Q",
        marks: 10,
      },
    })
    const q = await prisma.quiz.create({
      data: {
        tenantId: world.admin.tenantId,
        batchId,
        title,
        timeLimitMinutes: 10,
        opensAt: new Date(Date.now() - 86_400_000),
        closesAt: new Date(Date.now() + 86_400_000),
        status: "PUBLISHED",
        questions: {
          create: {
            tenantId: world.admin.tenantId,
            questionId: question.id,
            position: 1,
          },
        },
      },
    })
    return { id: q.id, questionId: question.id }
  }
  const attempt = (
    quiz: { id: string; questionId: string },
    attemptNo: number,
    score: number,
  ) =>
    prisma.quizAttempt.create({
      data: {
        tenantId: world.admin.tenantId,
        quizId: quiz.id,
        studentId: student.id,
        attemptNo,
        score,
        deadlineAt: new Date(),
        submittedAt: new Date(),
        questionIds: [quiz.questionId],
      },
    })
  const finish = () => setLessonDoneFor(student.ctx, { lessonId, done: true })

  beforeEach(async () => {
    world = await lmsWorld()
    student = await signInStudent(world, 1)
    const r = await saveLessonFor(world.admin, {
      courseId: world.computing,
      module: UNIT_1,
      title: "Loops",
      type: "Reading",
      body: "Text",
    })
    if (!r.ok) throw new Error(r.error)
    lessonId = r.data.id
    await setLessonPublishedFor(world.admin, { id: lessonId, published: true })
  })

  it("needs a quiz of the lesson's own course", async () => {
    const other = await quizOn(world.otherBatchId, "Business quiz")
    expect(await rule()).toMatchObject({ ok: false })
    expect(await rule({ quizIds: [other.id] })).toMatchObject({
      ok: false,
      error: "Choose the quiz a student must pass.",
    })
    const mine = await quizOn(world.batchId, "Loops quiz")
    expect(await courseQuizzes(world.admin, [world.computing])).toMatchObject([
      { id: mine.id, label: "Loops quiz (C1)" },
    ])
    expect(await rule({ quizIds: [mine.id] })).toMatchObject({ ok: true })
  })

  it("is finished once the student passes the quiz", async () => {
    const quiz = await quizOn(world.batchId, "Loops quiz")
    await rule({ quizIds: [quiz.id] })
    expect(await finish()).toMatchObject({
      ok: false,
      error: "Pass the quiz “Loops quiz” with 50% or more first.",
    })
    await attempt(quiz, 1, 3)
    expect(await finish()).toMatchObject({
      ok: false,
      error:
        "Pass the quiz “Loops quiz” with 50% or more first (your best is 30%).",
    })
    await attempt(quiz, 2, 5)
    const course = await courseForStudent(student.ctx, world.computing)
    expect(course!.quizzes[lessonId]).toMatchObject({ passed: true, best: 50 })
    expect(await finish()).toMatchObject({ ok: true, data: { done: true } })
  })

  it("never holds back a batch without the quiz, or after it was deleted", async () => {
    // A rule saved before quizzes could be chosen has none.
    await prisma.lessonRule.create({
      data: {
        tenantId: world.admin.tenantId,
        lessonId,
        completion: "QUIZ_PASSED",
      },
    })
    expect(await finish()).toMatchObject({ ok: true })
    await setLessonDoneFor(student.ctx, { lessonId, done: false })
    const quiz = await quizOn(world.batchId, "Loops quiz")
    await rule({ quizIds: [quiz.id] })
    expect(await finish()).toMatchObject({ ok: false })
    await prisma.quiz.delete({ where: { id: quiz.id } })
    expect(await finish()).toMatchObject({ ok: true })
  })
})
