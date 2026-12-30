import { beforeEach, describe, expect, it } from "vitest"
import { defaultQuizOptions } from "@/lib/lms-rules"
import { prisma } from "@/server/db/prisma"
import {
  lmsWorld,
  signInStudent,
  signInTrainer,
  UNIT_1,
  UNIT_2,
  type LmsWorld,
} from "@/test/lms-fixture"
import { deleteQuestionFor, saveQuestionFor } from "./questions"
import {
  approvalItems,
  approveQuizFor,
  closeQuizFor,
  getQuiz,
  listQuizzes,
  returnQuizFor,
  saveQuizFor,
  setAccommodationFor,
  submitForApprovalFor,
} from "./quizzes"

describe("quizzes", () => {
  let world: LmsWorld
  let questions: string[]

  async function question(text: string, unit = UNIT_1) {
    const r = await saveQuestionFor(world.admin, {
      courseId: world.computing,
      unit,
      type: "Multiple choice",
      text,
      options: ["Yes", "No"],
      answer: 0,
      marks: 2,
      difficulty: "Easy",
    })
    if (!r.ok) throw new Error(r.error)
    return r.data.id
  }

  const quiz = (patch: Record<string, unknown> = {}) => ({
    batchId: world.batchId,
    title: "Networking basics",
    timeLimit: 15,
    maxAttempts: 1,
    opens: "2090-10-01",
    closes: "2090-10-04",
    shuffle: true,
    resultsImmediate: true,
    questionIds: questions,
    options: defaultQuizOptions,
    accommodations: [],
    intent: "submit",
    ...patch,
  })

  beforeEach(async () => {
    world = await lmsWorld()
    questions = [
      await question("Is TCP reliable?"),
      await question("Is UDP connectionless?"),
      await question("Is a switch layer 2?", UNIT_2),
    ]
  })

  it("publishes an admin quiz directly, with its options", async () => {
    const saved = await saveQuizFor(
      world.admin,
      quiz({
        options: {
          ...defaultQuizOptions,
          draw: 2,
          sectionsByUnit: true,
          negative: 0.25,
          review: "Marks only",
          lockdown: true,
        },
      }),
    )
    expect(saved).toMatchObject({ ok: true, data: { status: "Published" } })
    const id = saved.ok ? saved.data.id : ""
    const detail = await getQuiz(world.admin, id)
    expect(detail).toMatchObject({
      status: "Published",
      totalMarks: 6,
      options: {
        draw: 2,
        sectionsByUnit: true,
        negative: 0.25,
        review: "Marks only",
        lockdown: true,
      },
    })
    expect(detail?.questions.map((q) => q.text)).toEqual([
      "Is TCP reliable?",
      "Is UDP connectionless?",
      "Is a switch layer 2?",
    ])
    expect(await prisma.quizSection.count()).toBe(2)
    expect(await listQuizzes(world.admin)).toMatchObject([
      { id, batch: "C1", questions: 3, marks: 6, status: "Published" },
    ])
  })

  it("holds a trainer's quiz for approval, hidden from students until approved", async () => {
    const trainer = await signInTrainer(world)
    const ayesha = await signInStudent(world, 1)
    const saved = await saveQuizFor(trainer, quiz())
    expect(saved).toMatchObject({
      ok: true,
      data: { status: "Pending approval" },
    })
    const id = saved.ok ? saved.data.id : ""
    expect(await listQuizzes(ayesha.ctx)).toEqual([])
    expect(await approvalItems(world.admin)).toMatchObject([
      { id, by: "Usman Tariq", questions: 3 },
    ])
    expect(await approvalItems(trainer)).toEqual([])
    expect(await approveQuizFor(trainer, { id })).toMatchObject({ ok: false })

    expect(await approveQuizFor(world.admin, { id })).toMatchObject({
      ok: true,
    })
    expect(await listQuizzes(ayesha.ctx)).toMatchObject([
      { id, status: "Published" },
    ])
    // Trainers cannot change a published quiz.
    expect(
      await saveQuizFor(trainer, { ...quiz({ title: "Changed" }), id }),
    ).toMatchObject({ ok: false })
  })

  it("returns a quiz with a note, and the trainer sends it again", async () => {
    const trainer = await signInTrainer(world)
    const saved = await saveQuizFor(trainer, quiz({ intent: "draft" }))
    const id = saved.ok ? saved.data.id : ""
    expect((await getQuiz(trainer, id))?.canSend).toBe(true)
    await submitForApprovalFor(trainer, { id })
    expect(
      await returnQuizFor(world.admin, {
        id,
        note: "Add a subnetting question.",
      }),
    ).toMatchObject({ ok: true })
    expect(await getQuiz(trainer, id)).toMatchObject({
      status: "Draft",
      returnNote: "Add a subnetting question.",
    })
    await submitForApprovalFor(trainer, { id })
    expect(await getQuiz(trainer, id)).toMatchObject({
      status: "Pending approval",
      returnNote: undefined,
    })
  })

  it("refuses a closing date before the opening date, and other batches", async () => {
    expect(
      await saveQuizFor(
        world.admin,
        quiz({ opens: "2090-10-05", closes: "2090-10-01" }),
      ),
    ).toMatchObject({
      ok: false,
      fieldErrors: { closes: ["The quiz must close after it opens."] },
    })
    const trainer = await signInTrainer(world)
    expect(
      await saveQuizFor(
        trainer,
        quiz({ batchId: world.otherBatchId, questionIds: [] }),
      ),
    ).toMatchObject({ ok: false })
  })

  it("refuses a trainer whose Publish quizzes switch is off", async () => {
    const off = await signInTrainer(world, { "quizzes.publish": false })
    expect(await saveQuizFor(off, quiz())).toMatchObject({ ok: false })
  })

  it("keeps a question that was archived after it went on the quiz", async () => {
    const saved = await saveQuizFor(world.admin, quiz())
    const id = saved.ok ? saved.data.id : ""
    expect(
      await deleteQuestionFor(world.admin, { id: questions[0] }),
    ).toMatchObject({ ok: true, data: { archived: true } })
    expect(
      await saveQuizFor(world.admin, { ...quiz({ timeLimit: 20 }), id }),
    ).toMatchObject({ ok: true })
    // It is gone from the bank, so a new quiz cannot use it.
    expect(
      await saveQuizFor(world.admin, quiz({ title: "Second quiz" })),
    ).toMatchObject({
      ok: false,
      error: "Some questions are not in this course's bank.",
    })
  })

  it("says which quiz option is wrong", async () => {
    expect(
      await saveQuizFor(
        world.admin,
        quiz({ options: { ...defaultQuizOptions, perQuestionSeconds: 5 } }),
      ),
    ).toMatchObject({
      ok: false,
      fieldErrors: { options: ["Give at least 10 seconds per question."] },
    })
  })

  it("fixes the questions once a student has started", async () => {
    const saved = await saveQuizFor(world.admin, quiz())
    const id = saved.ok ? saved.data.id : ""
    const ayesha = await signInStudent(world, 1)
    await prisma.quizAttempt.create({
      data: {
        tenantId: world.admin.tenantId,
        quizId: id,
        studentId: ayesha.id,
        deadlineAt: new Date(),
      },
    })
    expect(
      await saveQuizFor(world.admin, {
        ...quiz({ questionIds: questions.slice(0, 2) }),
        id,
      }),
    ).toMatchObject({
      ok: false,
      error: "Students have started this quiz; its questions cannot change.",
    })
    // Other settings may still change.
    expect(
      await saveQuizFor(world.admin, { ...quiz({ timeLimit: 20 }), id }),
    ).toMatchObject({ ok: true })
    expect(await closeQuizFor(world.admin, { id })).toMatchObject({ ok: true })
    expect((await getQuiz(world.admin, id))?.status).toBe("Closed")
  })

  it("gives extra time only to students on the batch", async () => {
    const ayesha = await signInStudent(world, 1)
    const other = await signInStudent(world, 2, world.otherBatchId)
    const saved = await saveQuizFor(
      world.admin,
      quiz({ accommodations: [{ studentId: ayesha.id, extraMinutes: 10 }] }),
    )
    const id = saved.ok ? saved.data.id : ""
    expect((await getQuiz(world.admin, id))?.accommodations).toEqual([
      { studentId: ayesha.id, name: "Student 1", extraMinutes: 10 },
    ])
    expect(
      await setAccommodationFor(world.admin, {
        quizId: id,
        studentId: other.id,
        extraMinutes: 5,
      }),
    ).toMatchObject({ ok: false })
    await setAccommodationFor(world.admin, {
      quizId: id,
      studentId: ayesha.id,
      extraMinutes: 0,
    })
    expect((await getQuiz(world.admin, id))?.accommodations).toEqual([])
  })
})
