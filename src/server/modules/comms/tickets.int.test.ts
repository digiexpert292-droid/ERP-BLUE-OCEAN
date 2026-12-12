import { beforeEach, describe, expect, it } from "vitest"
import { prisma } from "@/server/db/prisma"
import { lmsWorld, signInStudent, type LmsWorld } from "@/test/lms-fixture"
import {
  deskTickets,
  listTickets,
  raiseTicketFor,
  replyTicketFor,
  ticketDetail,
  updateTicketFor,
} from "./tickets"

const ticket = {
  subject: "Cannot open my results",
  category: "Technical",
  body: "The results page shows an error since Monday.",
}

describe("support tickets", () => {
  let world: LmsWorld

  beforeEach(async () => {
    delete process.env.RESEND_API_KEY
    delete process.env.INNGEST_EVENT_KEY
    world = await lmsWorld()
  })

  async function raise(ctx: Parameters<typeof raiseTicketFor>[0]) {
    const r = await raiseTicketFor(ctx, ticket)
    if (!r.ok) throw new Error(r.error)
    return r.data.number
  }

  it("keeps a student out of another student's ticket, even by number", async () => {
    const s1 = await signInStudent(world, 1)
    const s2 = await signInStudent(world, 2)
    const number = await raise(s1.ctx)
    expect(number).toMatch(/^TCK-\d{4}$/)
    expect(await ticketDetail(s2.ctx, number)).toBeNull()
    expect(await listTickets(s2.ctx)).toHaveLength(0)
    expect((await replyTicketFor(s2.ctx, { number, body: "me too" })).ok).toBe(
      false,
    )
    expect((await ticketDetail(s1.ctx, number))?.replies).toHaveLength(1)
    expect(await deskTickets(world.admin)).toMatchObject({ open: 1 })
    expect(await deskTickets(s1.ctx)).toMatchObject({ open: 0 })
  })

  it("never repeats a number when two tickets are raised at once", async () => {
    const s1 = await signInStudent(world, 1)
    const numbers = await Promise.all([raise(s1.ctx), raise(s1.ctx)])
    expect(new Set(numbers).size).toBe(2)
  })

  it("does not let the raiser change the status", async () => {
    const s1 = await signInStudent(world, 1)
    const number = await raise(s1.ctx)
    const r = await updateTicketFor(s1.ctx, { number, status: "Resolved" })
    expect(r.ok).toBe(false)
    expect((await ticketDetail(s1.ctx, number))?.status).toBe("Open")
  })

  it("moves Open to In progress on a desk reply and tells the raiser", async () => {
    const s1 = await signInStudent(world, 1)
    const number = await raise(s1.ctx)
    const r = await replyTicketFor(world.admin, {
      number,
      body: "Please clear your cache and try again.",
    })
    expect(r).toMatchObject({ ok: true, data: { status: "In progress" } })
    expect(
      await prisma.notification.count({
        where: { userId: s1.ctx.viewer!.membershipId, type: "Ticket" },
      }),
    ).toBe(1)
  })

  it("reopens a resolved ticket when the raiser replies", async () => {
    const s1 = await signInStudent(world, 1)
    const number = await raise(s1.ctx)
    expect(
      (await updateTicketFor(world.admin, { number, status: "Resolved" })).ok,
    ).toBe(true)
    const r = await replyTicketFor(s1.ctx, { number, body: "Still broken." })
    expect(r).toMatchObject({ ok: true, data: { status: "Open" } })
  })
})
