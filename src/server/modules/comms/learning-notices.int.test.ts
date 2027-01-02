import { beforeEach, describe, expect, it } from "vitest"
import { defaultQuizOptions } from "@/lib/lms-rules"
import { addDays, campusToday } from "@/lib/time"
import type { Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { sendSurveyFor } from "@/server/modules/engagement/surveys"
import {
  answerQuestionFor,
  askQuestionFor,
} from "@/server/modules/lms/learning"
import {
  approveMarksFor,
  returnMarksFor,
  sendMarksFor,
} from "@/server/modules/lms/marks"
import { saveQuestionFor } from "@/server/modules/lms/questions"
import {
  approveQuizFor,
  returnQuizFor,
  saveQuizFor,
} from "@/server/modules/lms/quizzes"
import { markSubmissionFor } from "@/server/modules/lms/submissions"
import {
  lmsWorld,
  signInStudent,
  signInTrainer,
  UNIT_1,
  type LmsWorld,
} from "@/test/lms-fixture"
import { contacts, sendMessageFor } from "./messages"
import { saveRuleFor } from "./notifications"

const today = campusToday()

function must<T>(r: { ok: true; data: T } | { ok: false; error: string }): T {
  if (!r.ok) throw new Error(r.error)
  return r.data
}

describe("notices about teaching work", () => {
  let world: LmsWorld
  let trainer: Context
  let student: Awaited<ReturnType<typeof signInStudent>>
  let outsider: Awaited<ReturnType<typeof signInStudent>>

  beforeEach(async () => {
    delete process.env.BREVO_API_KEY
    delete process.env.INNGEST_EVENT_KEY
    world = await lmsWorld()
    student = await signInStudent(world, 1)
    outsider = await signInStudent(world, 2, world.otherBatchId)
    trainer = await signInTrainer(world)
    await prisma.notification.deleteMany({})
  })

  /** What the person was told since the last look. */
  const told = async (ctx: Context) => {
    const where = { userId: ctx.viewer!.membershipId, readAt: null }
    const rows = await prisma.notification.findMany({
      where,
      orderBy: { createdAt: "asc" },
    })
    await prisma.notification.updateMany({
      where,
      data: { readAt: new Date() },
    })
    return rows.map((n) => n.title)
  }

  it("tells the trainer and coordinator as marks go back and forth", async () => {
    const input = {
      batchId: world.batchId,
      unit: UNIT_1,
      rows: [{ studentId: student.id, score: 60, feedback: "" }],
    }
    const { id } = must(await sendMarksFor(trainer, input))
    expect(await told(world.admin)).toEqual([
      `${UNIT_1} marks waiting for approval`,
    ])
    must(await returnMarksFor(world.admin, { sheetId: id, note: "Check it" }))
    must(await sendMarksFor(trainer, input))
    must(await approveMarksFor(world.admin, { sheetId: id }))
    expect(await told(trainer)).toEqual([
      `C1 ${UNIT_1} marks: returned to you`,
      `C1 ${UNIT_1} marks: approved`,
    ])
    expect(await told(student.ctx)).toEqual([])
  })

  it("tells the trainer about a returned quiz and the batch about a new one", async () => {
    const q = must(
      await saveQuestionFor(trainer, {
        courseId: world.computing,
        unit: UNIT_1,
        type: "Multiple choice",
        text: "Is TCP reliable?",
        options: ["Yes", "No"],
        answer: 0,
        marks: 10,
        difficulty: "Easy",
      }),
    ).id
    const quiz = {
      batchId: world.batchId,
      title: "Quiz one",
      timeLimit: 15,
      maxAttempts: 1,
      opens: today,
      closes: addDays(today, 5),
      shuffle: false,
      resultsImmediate: true,
      questionIds: [q],
      options: defaultQuizOptions,
      accommodations: [],
      intent: "submit",
    }
    const { id } = must(await saveQuizFor(trainer, quiz))
    expect(await told(world.admin)).toEqual([
      "Quiz “Quiz one” waiting for approval",
    ])
    must(await returnQuizFor(world.admin, { id, note: "Too short" }))
    expect(await told(trainer)).toEqual(["C1 quiz “Quiz one”: returned to you"])
    expect(await told(student.ctx)).toEqual([])
    must(await saveQuizFor(trainer, { ...quiz, id }))
    must(await approveQuizFor(world.admin, { id }))
    expect(await told(trainer)).toEqual(["C1 quiz “Quiz one”: approved"])
    expect(await told(student.ctx)).toEqual(["New quiz: Quiz one"])
    // Editing a published quiz does not tell them again.
    must(await saveQuizFor(world.admin, { ...quiz, id, timeLimit: 20 }))
    expect(await told(student.ctx)).toEqual([])
    expect(await told(outsider.ctx)).toEqual([])
  })

  it("tells a student about marked work once per change", async () => {
    const a = await prisma.assignment.create({
      data: {
        tenantId: world.admin.tenantId,
        batchId: world.batchId,
        unit: UNIT_1,
        title: "Essay one",
        instructions: "",
        dueAt: new Date(Date.now() + 86_400_000),
        status: "PUBLISHED",
        submissions: {
          create: {
            tenantId: world.admin.tenantId,
            studentId: student.id,
            fileKey: "x/y.pdf",
          },
        },
      },
      include: { submissions: true },
    })
    const mark = { submissionId: a.submissions[0]!.id, marks: 72, feedback: "" }
    must(await markSubmissionFor(trainer, mark))
    must(await markSubmissionFor(trainer, mark))
    expect(await told(student.ctx)).toEqual(["Essay one is marked: 72/100"])
  })

  it("carries a lesson question to the trainer and its answer back", async () => {
    const lesson = await prisma.lesson.create({
      data: {
        tenantId: world.admin.tenantId,
        courseId: world.computing,
        module: UNIT_1,
        position: 1,
        title: "Loops",
        type: "READING",
        published: true,
      },
    })
    const { id } = must(
      await askQuestionFor(student.ctx, {
        lessonId: lesson.id,
        body: "What is a loop?",
      }),
    )
    expect(await told(trainer)).toEqual(["Student 1 asked a question"])
    must(await answerQuestionFor(trainer, { id, answer: "It repeats." }))
    expect(await told(student.ctx)).toEqual(["Your question was answered"])
  })

  it("tells only a survey's students, and nobody when the rule is off", async () => {
    const survey = (audience: unknown) => ({
      title: "Course feedback",
      audience,
      anonymous: true,
      closes: addDays(today, 3),
      questions: [{ kind: "rating", text: "How was it?" }],
    })
    must(
      await sendSurveyFor(
        world.admin,
        survey({ kind: "batch", batchId: world.batchId }),
      ),
    )
    expect(await told(student.ctx)).toEqual(["Please answer: Course feedback"])
    expect(await told(outsider.ctx)).toEqual([])
    must(
      await sendSurveyFor(
        world.admin,
        survey({ kind: "course", courseId: world.business }),
      ),
    )
    expect(await told(outsider.ctx)).toHaveLength(1)
    must(
      await saveRuleFor(world.admin, {
        key: "survey",
        enabled: false,
        channels: ["Portal"],
      }),
    )
    must(await sendSurveyFor(world.admin, survey({ kind: "all" })))
    expect(await told(student.ctx)).toEqual([])
  })

  it("links a trainer's message notice to their own Messages page", async () => {
    const to = (await contacts(student.ctx)).find(
      (c) => c.name === "Usman Tariq",
    )!
    must(
      await sendMessageFor(student.ctx, {
        toUserId: to.id,
        subject: "Homework",
        body: "May I send it tomorrow?",
      }),
    )
    const n = await prisma.notification.findFirstOrThrow({
      where: { userId: trainer.viewer!.membershipId },
    })
    expect(n.link).toBe("/trainer/messages")
  })
})
