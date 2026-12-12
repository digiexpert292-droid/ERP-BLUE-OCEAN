import { beforeEach, describe, expect, it } from "vitest"
import { defaultQuizOptions } from "@/lib/lms-rules"
import { addDays, campusToday } from "@/lib/time"
import type { Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import {
  lmsWorld,
  signInStudent,
  signInTrainer,
  UNIT_1,
  type LmsWorld,
} from "@/test/lms-fixture"
import { saveAssignmentFor } from "./assignments"
import { saveAnswerFor, startAttemptFor, submitAttemptFor } from "./attempts"
import { saveQuestionFor } from "./questions"
import { saveQuizFor } from "./quizzes"
import { deskLearning, studentLearning, trainerLearning } from "./stats"

describe("learning stats", () => {
  let world: LmsWorld
  let ayesha: { id: string; ctx: Context }

  beforeEach(async () => {
    world = await lmsWorld()
    ayesha = await signInStudent(world, 1)
    // Work due this week needs batches that are already running.
    await prisma.batch.updateMany({
      data: { startDate: new Date(`${addDays(campusToday(), -30)}T00:00:00Z`) },
    })
  })

  async function assignment(
    title: string,
    dueIn: number,
    batchId = world.batchId,
    status: "Draft" | "Published" = "Published",
  ) {
    const r = await saveAssignmentFor(world.admin, {
      batchId,
      unit: UNIT_1,
      title,
      instructions: "",
      due: addDays(campusToday(), dueIn),
      maxMarks: 50,
      rubricId: null,
      allowLate: false,
      latePenaltyPercent: 0,
      status,
    })
    if (!r.ok) throw new Error(r.error)
    return r.data.id
  }

  const submit = (assignmentId: string, studentId: string) =>
    prisma.submission.create({
      data: {
        tenantId: world.admin.tenantId,
        assignmentId,
        studentId,
        fileKey: "submissions/work.pdf",
      },
    })

  it("lists only the student's own unsubmitted work due within a week", async () => {
    await assignment("Due in three days", 3)
    await assignment("Due next month", 30)
    await assignment("Still a draft", 2, world.batchId, "Draft")
    await assignment("Another batch", 3, world.otherBatchId)
    await submit(await assignment("Already handed in", 2), ayesha.id)

    const mine = await studentLearning(ayesha.ctx)
    expect(mine.dueSoon.map((a) => a.title)).toEqual(["Due in three days"])
    expect(mine.openQuizzes).toEqual([])
    expect(mine.progress).toMatchObject([{ name: "HNC Computing", percent: 0 }])
  })

  it("lists open quizzes the student can still take", async () => {
    const q = await saveQuestionFor(world.admin, {
      courseId: world.computing,
      unit: UNIT_1,
      type: "Multiple choice",
      text: "Is TCP reliable?",
      options: ["Yes", "No"],
      answer: 0,
      marks: 2,
      difficulty: "Easy",
    })
    if (!q.ok) throw new Error(q.error)
    const quiz = await saveQuizFor(world.admin, {
      batchId: world.batchId,
      title: "Networking basics",
      timeLimit: 15,
      maxAttempts: 1,
      opens: campusToday(),
      closes: "2099-12-31",
      shuffle: false,
      resultsImmediate: true,
      questionIds: [q.data.id],
      options: defaultQuizOptions,
      accommodations: [],
      intent: "submit",
    })
    if (!quiz.ok) throw new Error(quiz.error)
    expect(
      (await studentLearning(ayesha.ctx)).openQuizzes.map((x) => x.title),
    ).toEqual(["Networking basics"])

    // With its one attempt used, the quiz is no longer to do.
    const a = await startAttemptFor(ayesha.ctx, { quizId: quiz.data.id })
    if (!a.ok) throw new Error(a.error)
    await submitAttemptFor(ayesha.ctx, { attemptId: a.data.id })
    expect((await studentLearning(ayesha.ctx)).openQuizzes).toEqual([])
  })

  it("counts marking work only in the trainer's batches", async () => {
    const trainer = await signInTrainer(world)
    const bilal = await signInStudent(world, 2, world.otherBatchId)
    await submit(await assignment("REST API", 5), ayesha.id)
    await submit(
      await assignment("Marketing plan", 5, world.otherBatchId),
      bilal.id,
    )

    // A written quiz answer in C1 waits for marks.
    const q = await saveQuestionFor(world.admin, {
      courseId: world.computing,
      unit: UNIT_1,
      type: "Short answer",
      text: "Explain a three-way handshake.",
      marks: 5,
      difficulty: "Easy",
    })
    if (!q.ok) throw new Error(q.error)
    const quiz = await saveQuizFor(world.admin, {
      batchId: world.batchId,
      title: "Handshakes",
      timeLimit: 15,
      maxAttempts: 1,
      opens: campusToday(),
      closes: "2099-12-31",
      shuffle: false,
      resultsImmediate: false,
      questionIds: [q.data.id],
      options: defaultQuizOptions,
      accommodations: [],
      intent: "submit",
    })
    if (!quiz.ok) throw new Error(quiz.error)
    const a = await startAttemptFor(ayesha.ctx, { quizId: quiz.data.id })
    if (!a.ok) throw new Error(a.error)
    await saveAnswerFor(ayesha.ctx, {
      attemptId: a.data.id,
      questionId: q.data.id,
      response: "SYN, SYN-ACK, ACK.",
    })
    await submitAttemptFor(ayesha.ctx, { attemptId: a.data.id })

    const sheet = (
      batchId: string,
      unit: string,
      status: "SENT_FOR_APPROVAL" | "RETURNED",
    ) =>
      prisma.unitMarkSheet.create({
        data: { tenantId: world.admin.tenantId, batchId, unit, status },
      })
    await sheet(world.batchId, UNIT_1, "SENT_FOR_APPROVAL")
    await sheet(world.batchId, "Unit 2 Networking", "RETURNED")
    await sheet(world.otherBatchId, UNIT_1, "SENT_FOR_APPROVAL")

    expect(await trainerLearning(trainer)).toEqual({
      submissions: 1,
      assignments: 1,
      writtenAnswers: 1,
      sheetsSent: 1,
      sheetsReturned: 1,
    })
    expect(await trainerLearning(world.admin)).toMatchObject({
      submissions: 2,
      assignments: 2,
      sheetsSent: 2,
    })

    // Approvals wait on the desk, not on the trainer.
    expect(await deskLearning(trainer)).toEqual([])
    expect(await deskLearning(world.admin)).toEqual([
      { label: "Quizzes", count: 0, href: "/admin/quizzes?tab=approvals" },
      { label: "Unit marks", count: 2, href: "/admin/quizzes?tab=approvals" },
    ])
  })
})
