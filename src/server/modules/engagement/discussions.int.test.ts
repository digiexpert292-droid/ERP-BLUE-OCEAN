import { beforeEach, describe, expect, it } from "vitest"
import { prisma } from "@/server/db/prisma"
import { lmsWorld, signInStudent, type LmsWorld } from "@/test/lms-fixture"
import {
  acceptAnswerFor,
  discussionBoard,
  replyFor,
  setHiddenFor,
  startThreadFor,
} from "./discussions"

describe("discussions", () => {
  let world: LmsWorld
  let ayesha: Awaited<ReturnType<typeof signInStudent>>

  beforeEach(async () => {
    world = await lmsWorld()
    ayesha = await signInStudent(world, 1)
  })

  const ask = (ctx = ayesha.ctx, courseId = world.computing) =>
    startThreadFor(ctx, {
      courseId,
      title: "How do loops work?",
      body: "I am stuck on unit 1.",
    })

  it("keeps a student to their own course", async () => {
    expect(await ask(ayesha.ctx, world.business)).toMatchObject({ ok: false })
    await ask(world.admin, world.business)
    const board = await discussionBoard(ayesha.ctx)
    expect(board.forums.map((f) => f.id)).toEqual([world.computing])
    expect(board.threads).toEqual([])
  })

  it("never gives a student hidden threads or posts", async () => {
    const t = await ask()
    const threadId = t.ok ? t.data.id : ""
    const r = await replyFor(world.admin, { threadId, body: "Off topic" })
    const postId = r.ok ? r.data.id : ""
    await setHiddenFor(world.admin, { threadId, postId, hidden: true })
    let board = await discussionBoard(ayesha.ctx)
    expect(board.threads[0]!.posts).toHaveLength(1)
    await setHiddenFor(world.admin, { threadId, hidden: true })
    board = await discussionBoard(ayesha.ctx)
    expect(board.threads).toEqual([])
    expect((await discussionBoard(world.admin)).threads).toHaveLength(1)
  })

  it("creates one forum when two first threads race", async () => {
    await Promise.all([ask(), ask(world.admin)])
    expect(
      await prisma.forum.count({ where: { courseId: world.computing } }),
    ).toBe(1)
  })

  it("lets only moderators accept, and only posts of the thread", async () => {
    const a = await ask()
    const b = await ask()
    const threadId = a.ok ? a.data.id : ""
    const other = b.ok ? b.data.id : ""
    const r = await replyFor(world.admin, { threadId, body: "Use a for loop." })
    const postId = r.ok ? r.data.id : ""
    expect(
      await acceptAnswerFor(ayesha.ctx, { threadId, postId }),
    ).toMatchObject({ ok: false })
    expect(
      await setHiddenFor(ayesha.ctx, { threadId, postId, hidden: true }),
    ).toMatchObject({ ok: false })
    expect(
      await acceptAnswerFor(world.admin, { threadId: other, postId }),
    ).toMatchObject({ ok: false })
    expect(
      await acceptAnswerFor(world.admin, { threadId, postId }),
    ).toMatchObject({ ok: true })
  })
})
