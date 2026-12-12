import { beforeEach, describe, expect, it, vi } from "vitest"
import type { Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { lmsWorld, signInStudent, type LmsWorld } from "@/test/lms-fixture"

const ai = vi.hoisted(() => ({ ready: true, reply: "ok" as string | Error }))
vi.mock("@/server/integrations/ai", async () => {
  const { ActionError } = await import("@/server/actions/define-action")
  return {
    AI_MODEL: "test",
    aiReady: () => ai.ready,
    complete: async () => {
      if (!ai.ready) throw new ActionError("AI is off")
      if (ai.reply instanceof Error)
        throw new ActionError("The AI service is not responding. Try again.")
      return ai.reply
    },
  }
})

import {
  atRiskStudents,
  runAssistantFor,
  runQuizFor,
  runSummaryFor,
} from "./features"
import { aiState, setAiFeatureFor } from "./usage"

const goodQuiz = JSON.stringify(
  Array.from({ length: 5 }, (_, i) => ({
    question: `Question ${i + 1}?`,
    options: ["a", "b", "c", "d"],
    answer: i % 4,
  })),
)

describe("AI features", () => {
  let world: LmsWorld
  let admin: Context

  beforeEach(async () => {
    ai.ready = true
    ai.reply = "An answer."
    world = await lmsWorld()
    await prisma.tenant.update({
      where: { id: world.admin.tenantId },
      data: { limits: { aiCredits: 50 } },
    })
    admin = { ...world.admin, modules: new Set([...world.admin.modules, "ai"]) }
  })

  it("says AI is off with no key and spends nothing", async () => {
    ai.ready = false
    for (const r of [
      await runAssistantFor(admin, { question: "Hi", screen: "Home" }),
      await runQuizFor(admin, { topic: "Networks" }),
      await runSummaryFor(admin),
    ])
      expect(r).toEqual({ ok: false, error: "AI is off" })
    expect((await aiState(admin)).used).toBe(0)
  })

  it("spends credits only after a good reply", async () => {
    ai.reply = new Error("down")
    const failed = await runAssistantFor(admin, { question: "Hi", screen: "x" })
    expect(failed.ok).toBe(false)
    expect((await aiState(admin)).used).toBe(0)

    ai.reply = "Hello"
    const ok = await runAssistantFor(admin, { question: "Hi", screen: "x" })
    expect(ok).toEqual({ ok: true, data: { text: "Hello" }, cost: 5 })
    expect((await aiState(admin)).used).toBe(5)
  })

  it("refuses credits over the monthly limit", async () => {
    ai.reply = goodQuiz
    expect((await runQuizFor(admin, { topic: "Networks" })).ok).toBe(true)
    const second = await runQuizFor(admin, { topic: "Networks" })
    expect(second.ok).toBe(false)
    if (!second.ok) expect(second.error).toMatch(/Not enough AI credits/)
    expect((await aiState(admin)).used).toBe(40)
  })

  it("refuses a malformed quiz reply", async () => {
    ai.reply = '[{"question":"Only one?"}]'
    const r = await runQuizFor(admin, { topic: "Networks" })
    expect(r).toEqual({
      ok: false,
      error: "The AI reply could not be read as a quiz. Try again.",
    })
    expect((await aiState(admin)).used).toBe(0)
  })

  it("refuses a feature that is switched off", async () => {
    expect(
      (await setAiFeatureFor(admin, { feature: "assistant", on: false })).ok,
    ).toBe(true)
    const r = await runAssistantFor(admin, { question: "Hi", screen: "x" })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toMatch(/switched off/)
  })

  it("flags a student under 75% attendance, without a model call", async () => {
    const s = await signInStudent(world, 1)
    const t0 = new Date("2090-01-01T04:00:00Z")
    for (let i = 0; i < 4; i++) {
      const session = await prisma.classSession.create({
        data: {
          tenantId: admin.tenantId,
          batchId: world.batchId,
          startsAt: new Date(t0.getTime() + i * 864e5),
          endsAt: new Date(t0.getTime() + i * 864e5 + 36e5),
          topic: `Class ${i}`,
          status: "COMPLETED",
        },
      })
      await prisma.attendance.create({
        data: {
          tenantId: admin.tenantId,
          sessionId: session.id,
          studentId: s.id,
          mark: i === 0 ? "PRESENT" : "ABSENT",
        },
      })
    }
    ai.ready = false
    const list = await atRiskStudents(admin)
    expect(list).toHaveLength(1)
    expect(list[0]!.risk.reasons[0]).toMatch(/^Attendance 25%/)
    // The page shows the printed student number, not the internal id.
    const { studentNo } = await prisma.student.findUniqueOrThrow({
      where: { id: s.id },
      select: { studentNo: true },
    })
    expect(list[0]!.studentNo).toBe(studentNo)
    await expect(atRiskStudents(s.ctx)).rejects.toThrow()
  })
})
