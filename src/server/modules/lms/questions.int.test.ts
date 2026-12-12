import { beforeEach, describe, expect, it } from "vitest"
import { questionFromCsv } from "@/lib/lms-rules"
import { prisma } from "@/server/db/prisma"
import {
  lmsWorld,
  signInStudent,
  signInTrainer,
  UNIT_1,
  UNIT_2,
  type LmsWorld,
} from "@/test/lms-fixture"
import {
  deleteQuestionFor,
  importQuestionsFor,
  listQuestions,
  questionCourses,
  saveQuestionFor,
} from "./questions"

describe("question bank", () => {
  let world: LmsWorld

  const mcq = (patch: Record<string, unknown> = {}) => ({
    courseId: world.computing,
    unit: UNIT_1,
    type: "Multiple choice",
    text: "Which port does HTTPS use?",
    options: ["80", "443", "21"],
    answer: 1,
    marks: 2,
    difficulty: "Easy",
    ...patch,
  })

  async function add(patch: Record<string, unknown> = {}) {
    const r = await saveQuestionFor(world.admin, mcq(patch))
    if (!r.ok) throw new Error(r.error)
    return r.data.id
  }

  beforeEach(async () => {
    world = await lmsWorld()
  })

  it("saves each type with its own answer and reads it back", async () => {
    await add()
    await add({
      type: "Matching",
      text: "Match the layer to its job.",
      options: undefined,
      answer: undefined,
      pairs: [
        ["IP", "Routing"],
        ["TCP", "Delivery"],
      ],
      unit: UNIT_2,
      tags: ["layers"],
    })
    await add({
      type: "Numeric",
      text: "How many bits are in an IPv4 address?",
      options: undefined,
      answer: undefined,
      numeric: { value: 32, tolerance: 0 },
    })

    const all = await listQuestions(world.admin, { courseId: world.computing })
    expect(all).toHaveLength(3)
    expect(all.find((q) => q.type === "Multiple choice")).toMatchObject({
      options: ["80", "443", "21"],
      answer: 1,
      marks: 2,
      difficulty: "Easy",
    })
    expect(all.find((q) => q.type === "Matching")).toMatchObject({
      pairs: [
        ["IP", "Routing"],
        ["TCP", "Delivery"],
      ],
      tags: ["layers"],
    })
    expect(await listQuestions(world.admin, { type: "Numeric" })).toMatchObject(
      [{ numeric: { value: 32, tolerance: 0 } }],
    )
    expect(await listQuestions(world.admin, { unit: UNIT_2 })).toHaveLength(1)
  })

  it("refuses an MCQ whose answer is outside its options, and a foreign unit", async () => {
    expect(
      await saveQuestionFor(world.admin, mcq({ answer: 3 })),
    ).toMatchObject({
      ok: false,
      error: "Mark one of the options as the right answer.",
    })
    expect(
      await saveQuestionFor(world.admin, mcq({ unit: "Unit 9 Marketing" })),
    ).toMatchObject({ ok: false })
    expect(
      await saveQuestionFor(
        world.admin,
        mcq({ type: "Matching", pairs: [["IP", "Routing"]] }),
      ),
    ).toMatchObject({ ok: false, error: "Give at least two complete pairs." })
    expect(await prisma.question.count()).toBe(0)
  })

  it("imports nothing when one CSV row is bad, and lists that row", async () => {
    const rows = [
      [
        "Multiple choice",
        UNIT_1,
        "Which port does SSH use?",
        "21|22|23",
        "2",
        "1",
        "Easy",
      ],
      [
        "Multiple choice",
        UNIT_1,
        "Which port does FTP use?",
        "20|21",
        "5",
        "1",
        "Easy",
      ],
      [
        "True / false",
        UNIT_1,
        "TCP is connectionless.",
        "",
        "2",
        "1",
        "Medium",
      ],
    ].map((cells, i) => {
      const parsed = questionFromCsv(cells, world.computing)
      return {
        line: i + 2,
        question: "question" in parsed ? parsed.question : { text: "" },
      }
    })

    const refused = await importQuestionsFor(world.admin, {
      courseId: world.computing,
      rows,
    })
    expect(refused).toMatchObject({
      ok: false,
      fieldErrors: { rows: [expect.stringMatching(/^Row 3:/)] },
    })
    expect(await prisma.question.count()).toBe(0)

    const fixed = rows.filter((r) => r.line !== 3)
    expect(
      await importQuestionsFor(world.admin, {
        courseId: world.computing,
        rows: fixed,
      }),
    ).toMatchObject({ ok: true, data: { added: 2 } })
    expect(await prisma.question.count()).toBe(2)
  })

  it("archives a question students answered, and deletes an unused one", async () => {
    const used = await add()
    const unused = await add({ text: "Which port does DNS use?" })
    const { id: studentId } = await signInStudent(world, 1)
    const quiz = await prisma.quiz.create({
      data: {
        tenantId: world.admin.tenantId,
        batchId: world.batchId,
        title: "Ports",
        timeLimitMinutes: 10,
        opensAt: new Date("2090-10-01"),
        closesAt: new Date("2090-10-02"),
        questions: {
          create: {
            tenantId: world.admin.tenantId,
            questionId: used,
            position: 1,
          },
        },
      },
    })
    await prisma.quizAttempt.create({
      data: {
        tenantId: world.admin.tenantId,
        quizId: quiz.id,
        studentId,
        deadlineAt: new Date(),
        questionIds: [used],
        answers: {
          create: {
            tenantId: world.admin.tenantId,
            questionId: used,
            response: 1,
          },
        },
      },
    })

    // Answered questions cannot change under past attempts.
    expect(
      await saveQuestionFor(world.admin, {
        ...mcq({ text: "Changed text" }),
        id: used,
      }),
    ).toMatchObject({ ok: false })

    expect(await deleteQuestionFor(world.admin, { id: used })).toMatchObject({
      ok: true,
      data: { archived: true },
    })
    expect(await deleteQuestionFor(world.admin, { id: unused })).toMatchObject({
      ok: true,
      data: { archived: false },
    })
    expect(await listQuestions(world.admin)).toEqual([])
    const kept = await prisma.question.findUniqueOrThrow({
      where: { id: used },
    })
    expect(kept.archivedAt).toBeInstanceOf(Date)
    expect(await prisma.question.count()).toBe(1)
  })

  it("lets a trainer manage only the bank of the courses they teach", async () => {
    const trainer = await signInTrainer(world)
    expect((await questionCourses(trainer)).map((c) => c.name)).toEqual([
      "HNC Computing",
    ])
    expect(await saveQuestionFor(trainer, mcq())).toMatchObject({ ok: true })
    expect(
      await saveQuestionFor(trainer, mcq({ courseId: world.business })),
    ).toMatchObject({ ok: false })
    await add({ courseId: world.business, text: "What is a balance sheet?" })
    expect((await listQuestions(trainer)).map((q) => q.courseId)).toEqual([
      world.computing,
    ])
  })
})
