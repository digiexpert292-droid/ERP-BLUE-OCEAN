import { beforeEach, describe, expect, it } from "vitest"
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
import {
  saveLessonFor,
  saveLessonRuleFor,
  setLessonPublishedFor,
} from "./content"
import {
  answerQuestionFor,
  askQuestionFor,
  courseForStudent,
  deleteNoteFor,
  lessonQuestionsFor,
  myCourses,
  recordViewFor,
  saveNoteFor,
  setLessonDoneFor,
} from "./learning"

describe("learning a course", () => {
  let world: LmsWorld
  let ayesha: { id: string; ctx: Context }

  /** A published reading lesson on HNC Computing. */
  async function lesson(title: string, published = true) {
    const r = await saveLessonFor(world.admin, {
      courseId: world.computing,
      module: UNIT_1,
      title,
      type: "Reading",
      body: "Read this.",
    })
    if (!r.ok) throw new Error(r.error)
    if (published)
      await setLessonPublishedFor(world.admin, { id: r.data.id, published })
    return r.data.id
  }

  const rule = (lessonId: string, patch: Record<string, unknown>) =>
    saveLessonRuleFor(world.admin, {
      lessonId,
      release: "Immediately",
      completeWhen: "Viewed",
      ...patch,
    })

  beforeEach(async () => {
    world = await lmsWorld()
    ayesha = await signInStudent(world, 1)
  })

  it("counts progress over published lessons only", async () => {
    const a = await lesson("First")
    await lesson("Second")
    await lesson("Draft", false)
    await setLessonDoneFor(ayesha.ctx, { lessonId: a, done: true })

    expect(await myCourses(ayesha.ctx)).toMatchObject([
      {
        id: world.computing,
        name: "HNC Computing",
        batchCode: "C1",
        lessons: 2,
        done: 1,
        percent: 50,
      },
    ])
    const course = await courseForStudent(ayesha.ctx, world.computing)
    expect(course?.lessons.map((l) => l.title)).toEqual(["First", "Second"])
    expect(course?.done).toEqual([a])

    // Undo takes it back off.
    await setLessonDoneFor(ayesha.ctx, { lessonId: a, done: false })
    expect((await myCourses(ayesha.ctx))[0]?.done).toBe(0)
  })

  it("refuses to complete a lesson that is not open yet", async () => {
    const later = await lesson("Opens tomorrow")
    await rule(later, {
      release: "On date",
      releaseDate: addDays(campusToday(), 1),
    })
    expect(
      await setLessonDoneFor(ayesha.ctx, { lessonId: later, done: true }),
    ).toMatchObject({ ok: false, error: expect.stringMatching(/^Opens on/) })

    const first = await lesson("First")
    const second = await lesson("Second")
    await rule(second, { prerequisiteIds: [first] })
    expect(
      await setLessonDoneFor(ayesha.ctx, { lessonId: second, done: true }),
    ).toMatchObject({ ok: false, error: "Finish “First” first" })
    await setLessonDoneFor(ayesha.ctx, { lessonId: first, done: true })
    expect(
      await setLessonDoneFor(ayesha.ctx, { lessonId: second, done: true }),
    ).toMatchObject({ ok: true })
  })

  it("needs the minutes of a time-spent lesson, counting at most 5 minutes per call", async () => {
    const id = await lesson("Ten minutes")
    await rule(id, { completeWhen: "Time spent", minutes: 10 })

    expect(
      await recordViewFor(ayesha.ctx, { lessonId: id, seconds: 3600 }),
    ).toEqual({ ok: true, data: { seconds: 300 } })
    expect(
      await setLessonDoneFor(ayesha.ctx, { lessonId: id, done: true }),
    ).toMatchObject({
      ok: false,
      error: "Spend 10 minutes on this lesson first (5 so far).",
    })
    await recordViewFor(ayesha.ctx, { lessonId: id, seconds: 300 })
    expect(
      await setLessonDoneFor(ayesha.ctx, { lessonId: id, done: true }),
    ).toMatchObject({ ok: true })
    expect(
      (await courseForStudent(ayesha.ctx, world.computing))?.seconds[id],
    ).toBe(600)
  })

  it("keeps notes private to their writer", async () => {
    const id = await lesson("First")
    const sara = await signInStudent(world, 2)
    const note = await saveNoteFor(ayesha.ctx, { lessonId: id, body: "Mine" })
    if (!note.ok) throw new Error(note.error)

    expect(
      (await courseForStudent(ayesha.ctx, world.computing))?.notes[id],
    ).toEqual([{ id: note.data.id, body: "Mine" }])
    expect(
      (await courseForStudent(sara.ctx, world.computing))?.notes[id],
    ).toBeUndefined()
    expect(await deleteNoteFor(sara.ctx, { id: note.data.id })).toMatchObject({
      ok: false,
    })
    expect(await deleteNoteFor(ayesha.ctx, { id: note.data.id })).toEqual({
      ok: true,
      data: { deleted: true },
    })
  })

  it("shows a course only to students enrolled on it", async () => {
    const id = await lesson("First")
    const bilal = await signInStudent(world, 3, world.otherBatchId)
    expect(await courseForStudent(bilal.ctx, world.computing)).toBeNull()
    expect(
      await setLessonDoneFor(bilal.ctx, { lessonId: id, done: true }),
    ).toMatchObject({ ok: false, error: "This lesson is not open to you." })
    expect(await courseForStudent(world.admin, world.computing)).toBeNull()

    const draft = await lesson("Draft", false)
    expect(
      await setLessonDoneFor(ayesha.ctx, { lessonId: draft, done: true }),
    ).toMatchObject({ ok: false })
  })

  it("sends questions to the course's trainer, whose answer the class sees", async () => {
    const id = await lesson("First")
    const usman = await signInTrainer(world)
    const sara = await signInStudent(world, 2)
    const asked = await askQuestionFor(ayesha.ctx, {
      lessonId: id,
      body: "What is a variable?",
    })
    if (!asked.ok) throw new Error(asked.error)

    expect(await lessonQuestionsFor(usman)).toMatchObject([
      { lesson: "First", student: "Student 1", body: "What is a variable?" },
    ])
    expect(
      await answerQuestionFor(sara.ctx, { id: asked.data.id, answer: "No" }),
    ).toMatchObject({ ok: false })
    expect(
      await answerQuestionFor(usman, {
        id: asked.data.id,
        answer: "A named value.",
      }),
    ).toMatchObject({ ok: true })

    const seen = await courseForStudent(sara.ctx, world.computing)
    expect(seen?.questions[id]).toEqual([
      {
        id: asked.data.id,
        by: "Student 1",
        mine: false,
        body: "What is a variable?",
        answer: "A named value.",
        answeredBy: "Usman Tariq",
      },
    ])
    expect(
      await prisma.auditLog.count({ where: { recordType: "lesson_question" } }),
    ).toBe(2)
  })
})
