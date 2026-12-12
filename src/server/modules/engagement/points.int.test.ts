import { beforeEach, describe, expect, it } from "vitest"
import { pointValues } from "@/lib/engagement-rules"
import { prisma } from "@/server/db/prisma"
import { lmsWorld, signInStudent, type LmsWorld } from "@/test/lms-fixture"
import { replyFor, setHiddenFor, startThreadFor } from "./discussions"
import {
  classPoints,
  myAchievements,
  setLeaderboardOptOutFor,
  studentEngagement,
} from "./points"

describe("points and leaderboards", () => {
  let world: LmsWorld
  let ayesha: Awaited<ReturnType<typeof signInStudent>>
  let bilal: Awaited<ReturnType<typeof signInStudent>>

  beforeEach(async () => {
    world = await lmsWorld()
    ayesha = await signInStudent(world, 1)
    bilal = await signInStudent(world, 2)
  })

  const finishLesson = async (studentId: string, n: number) => {
    const lesson = await prisma.lesson.create({
      data: {
        tenantId: world.admin.tenantId,
        courseId: world.computing,
        module: "Unit 1",
        position: n,
        title: `Lesson ${n}`,
        type: "READING",
        published: true,
      },
    })
    await prisma.lessonProgress.create({
      data: {
        tenantId: world.admin.tenantId,
        lessonId: lesson.id,
        studentId,
        completedAt: new Date("2020-01-01T10:00:00Z"),
      },
    })
  }

  it("counts lessons and visible posts", async () => {
    await finishLesson(ayesha.id, 1)
    await finishLesson(ayesha.id, 2)
    const t = await startThreadFor(ayesha.ctx, {
      courseId: world.computing,
      title: "Help with loops",
      body: "Question",
    })
    const threadId = t.ok ? t.data.id : ""
    const r = await replyFor(ayesha.ctx, { threadId, body: "Second post" })
    let me = await studentEngagement(ayesha.ctx, ayesha.id)
    const streakDays = me.counts["streak-day"] ?? 0
    expect(me.points).toBe(
      2 * pointValues.lesson +
        2 * pointValues.post +
        streakDays * pointValues["streak-day"],
    )
    await setHiddenFor(world.admin, {
      threadId,
      postId: r.ok ? r.data.id : "",
      hidden: true,
    })
    me = await studentEngagement(ayesha.ctx, ayesha.id)
    expect(me.counts.post).toBe(1)
  })

  it("leaves opted-out students off others' boards but not their own", async () => {
    await finishLesson(bilal.id, 1)
    await setLeaderboardOptOutFor(bilal.ctx, { hidden: true })
    const mine = (await myAchievements(ayesha.ctx))!
    expect(mine.optedOut).toEqual([bilal.id])
    const his = (await myAchievements(bilal.ctx))!
    expect(his.rows.map((r) => r.id)).toContain(bilal.id)
  })

  it("keeps a student out of other batches and other students", async () => {
    await expect(classPoints(ayesha.ctx, world.otherBatchId)).rejects.toThrow()
    await expect(studentEngagement(ayesha.ctx, bilal.id)).rejects.toThrow()
    expect(await classPoints(ayesha.ctx, world.batchId)).toHaveLength(2)
  })
})
