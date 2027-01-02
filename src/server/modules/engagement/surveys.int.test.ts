import { beforeEach, describe, expect, it } from "vitest"
import { addDays, campusToday } from "@/lib/time"
import { prisma } from "@/server/db/prisma"
import { lmsWorld, signInStudent, type LmsWorld } from "@/test/lms-fixture"
import {
  answerSurveyFor,
  closeSurveyFor,
  listSurveys,
  mySurveys,
  sendSurveyFor,
  updateSurveyFor,
} from "./surveys"

describe("surveys", () => {
  let world: LmsWorld
  let ayesha: Awaited<ReturnType<typeof signInStudent>>

  beforeEach(async () => {
    world = await lmsWorld()
    ayesha = await signInStudent(world, 1)
  })

  const send = async (extra: Record<string, unknown> = {}) => {
    const r = await sendSurveyFor(world.admin, {
      title: "Course feedback",
      audience: { kind: "batch", batchId: world.batchId },
      anonymous: true,
      closes: addDays(campusToday(), 7),
      questions: [
        { kind: "rating", text: "How was the course?" },
        { kind: "choice", text: "Pace?", options: ["Slow", "Right", "Fast"] },
        { kind: "text", text: "Anything else?" },
      ],
      ...extra,
    })
    if (!r.ok) throw new Error(r.error)
    const s = await prisma.survey.findUniqueOrThrow({
      where: { id: r.data.id },
      include: { questions: { orderBy: { sortOrder: "asc" } } },
    })
    return { id: s.id, q: s.questions.map((x) => x.id) }
  }

  const answers = (q: string[], choice = "Right") => [
    { questionId: q[0]!, value: 4 },
    { questionId: q[1]!, value: choice },
    { questionId: q[2]!, value: "Good" },
  ]

  it("stores no respondent for an anonymous survey", async () => {
    const s = await send()
    expect(
      await answerSurveyFor(ayesha.ctx, {
        surveyId: s.id,
        answers: answers(s.q),
      }),
    ).toMatchObject({ ok: true })
    const [response] = await prisma.surveyResponse.findMany()
    expect(response!.respondentId).toBeNull()
    const [card] = await listSurveys(world.admin)
    expect(card!.responses[0]!.respondentName).toBe("")
    expect(await mySurveys(ayesha.ctx)).toEqual([])
  })

  it("refuses a second answer, even two at once", async () => {
    const s = await send()
    const both = await Promise.all([
      answerSurveyFor(ayesha.ctx, { surveyId: s.id, answers: answers(s.q) }),
      answerSurveyFor(ayesha.ctx, { surveyId: s.id, answers: answers(s.q) }),
    ])
    expect(both.filter((r) => r.ok)).toHaveLength(1)
    expect(await prisma.surveyResponse.count()).toBe(1)
  })

  it("refuses students outside the audience and closed surveys", async () => {
    const s = await send()
    const other = await signInStudent(world, 2, world.otherBatchId)
    expect(
      await answerSurveyFor(other.ctx, {
        surveyId: s.id,
        answers: answers(s.q),
      }),
    ).toMatchObject({ ok: false })
    await prisma.survey.update({
      where: { id: s.id },
      data: { closes: new Date(`${addDays(campusToday(), -1)}T00:00:00Z`) },
    })
    expect(
      await answerSurveyFor(ayesha.ctx, {
        surveyId: s.id,
        answers: answers(s.q),
      }),
    ).toMatchObject({ ok: false, error: "This survey is closed." })
  })

  it("refuses a choice that is not an option", async () => {
    const s = await send({ anonymous: false })
    expect(
      await answerSurveyFor(ayesha.ctx, {
        surveyId: s.id,
        answers: answers(s.q, "Very fast"),
      }),
    ).toMatchObject({ ok: false })
  })

  const change = (id: string, text: string) =>
    updateSurveyFor(world.admin, {
      id,
      title: "New title",
      audience: { kind: "batch", batchId: world.batchId },
      anonymous: true,
      closes: addDays(campusToday(), 9),
      questions: [{ kind: "rating", text }],
    })

  it("edits everything before the first answer, and only the title and date after", async () => {
    const s = await send()
    expect(await change(s.id, "First version")).toMatchObject({ ok: true })
    const [q] = await prisma.surveyQuestion.findMany()
    expect(q).toMatchObject({ text: "First version" })
    await answerSurveyFor(ayesha.ctx, {
      surveyId: s.id,
      answers: [{ questionId: q!.id, value: 5 }],
    })
    await change(s.id, "Second version")
    expect(await prisma.surveyQuestion.findMany()).toMatchObject([
      { id: q!.id, text: "First version" },
    ])
    expect(await prisma.surveyResponse.count()).toBe(1)
  })

  it("closes a survey early", async () => {
    const s = await send()
    expect(await closeSurveyFor(world.admin, { id: s.id })).toMatchObject({
      ok: true,
    })
    expect(await mySurveys(ayesha.ctx)).toEqual([])
    expect((await listSurveys(world.admin))[0]!.status).toBe("Closed")
    expect(await closeSurveyFor(world.admin, { id: s.id })).toMatchObject({
      ok: false,
    })
  })
})
