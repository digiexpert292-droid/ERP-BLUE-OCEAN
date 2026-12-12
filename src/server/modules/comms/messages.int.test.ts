import { beforeEach, describe, expect, it } from "vitest"
import { prisma } from "@/server/db/prisma"
import {
  lmsWorld,
  signInStudent,
  signInTrainer,
  type LmsWorld,
} from "@/test/lms-fixture"
import { contacts, myThreads, readThreadFor, sendMessageFor } from "./messages"

describe("messages", () => {
  let world: LmsWorld

  beforeEach(async () => {
    delete process.env.RESEND_API_KEY
    delete process.env.INNGEST_EVENT_KEY
    world = await lmsWorld()
  })

  it("keeps a student out of another student's thread, even by id", async () => {
    const s1 = await signInStudent(world, 1)
    const s2 = await signInStudent(world, 2)
    const r = await sendMessageFor(world.admin, {
      toUserId: s1.ctx.viewer!.membershipId,
      subject: "Your documents",
      body: "Please bring your CNIC copy.",
    })
    if (!r.ok) throw new Error(r.error)
    const threadId = r.data.threadId

    const [mine] = await myThreads(s1.ctx)
    expect(mine).toMatchObject({ id: threadId, unread: 1 })
    expect(await myThreads(s2.ctx)).toHaveLength(0)
    expect((await sendMessageFor(s2.ctx, { threadId, body: "Hi" })).ok).toBe(
      false,
    )
    expect((await readThreadFor(s2.ctx, { threadId })).ok).toBe(false)

    expect((await readThreadFor(s1.ctx, { threadId })).ok).toBe(true)
    expect((await myThreads(s1.ctx))[0]?.unread).toBe(0)
    expect(
      await prisma.notification.count({
        where: { userId: s1.ctx.viewer!.membershipId, type: "Message" },
      }),
    ).toBe(1)
  })

  it("stops a trainer with messages.send off from messaging a student", async () => {
    const s1 = await signInStudent(world, 1)
    const trainer = await signInTrainer(world, { "messages.send": false })
    const r = await sendMessageFor(trainer, {
      toUserId: s1.ctx.viewer!.membershipId,
      subject: "Homework",
      body: "Hello",
    })
    expect(r).toEqual({ ok: false, error: "You cannot message this person." })
    expect(
      (await contacts(trainer)).some(
        (c) => c.id === s1.ctx.viewer!.membershipId,
      ),
    ).toBe(false)
  })

  it("lets a trainer with the switch on message their own students only", async () => {
    const s1 = await signInStudent(world, 1)
    const other = await signInStudent(world, 2, world.otherBatchId)
    const trainer = await signInTrainer(world)
    const ok = await sendMessageFor(trainer, {
      toUserId: s1.ctx.viewer!.membershipId,
      subject: "Homework",
      body: "Hello",
    })
    expect(ok.ok).toBe(true)
    const no = await sendMessageFor(trainer, {
      toUserId: other.ctx.viewer!.membershipId,
      subject: "Homework",
      body: "Hello",
    })
    expect(no.ok).toBe(false)
    // The student can reply and sees their trainer as a contact.
    expect(
      (await contacts(s1.ctx)).some(
        (c) => c.id === trainer.viewer!.membershipId,
      ),
    ).toBe(true)
  })

  it("refuses an empty or over-long message", async () => {
    const s1 = await signInStudent(world, 1)
    const to = s1.ctx.viewer!.membershipId
    expect(
      (
        await sendMessageFor(world.admin, {
          toUserId: to,
          subject: "Hi",
          body: "",
        })
      ).ok,
    ).toBe(false)
    expect(
      (
        await sendMessageFor(world.admin, {
          toUserId: to,
          subject: "Hi",
          body: "x".repeat(5001),
        })
      ).ok,
    ).toBe(false)
  })
})
