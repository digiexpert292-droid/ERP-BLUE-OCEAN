import { beforeEach, describe, expect, it } from "vitest"
import { addDays, campusToday } from "@/lib/time"
import { prisma } from "@/server/db/prisma"
import { lmsWorld, signInStudent, type LmsWorld } from "@/test/lms-fixture"
import {
  eventDetail,
  listEvents,
  markEventAttendanceFor,
  rsvpFor,
  saveEventFor,
} from "./events"

const event = (over: Record<string, unknown> = {}) => ({
  title: "CV workshop",
  kind: "Workshop",
  date: addDays(campusToday(), 7),
  start: "10:00",
  end: "12:00",
  location: "Seminar Hall",
  audience: "Everyone",
  description: "",
  rsvp: true,
  ...over,
})

describe("events", () => {
  let world: LmsWorld

  beforeEach(async () => {
    delete process.env.RESEND_API_KEY
    delete process.env.INNGEST_EVENT_KEY
    world = await lmsWorld()
  })

  async function create(over: Record<string, unknown> = {}) {
    const r = await saveEventFor(world.admin, event(over))
    if (!r.ok) throw new Error(r.error)
    return r.data.id
  }

  it("notifies the audience of a new event and refuses end before start", async () => {
    const s1 = await signInStudent(world, 1)
    await create({ audience: "Batch", audienceRef: world.batchId })
    expect(
      await prisma.notification.count({
        where: { userId: s1.ctx.viewer!.membershipId, type: "Event" },
      }),
    ).toBe(1)
    const bad = await saveEventFor(
      world.admin,
      event({ start: "12:00", end: "10:00" }),
    )
    expect(bad.ok).toBe(false)
  })

  it("refuses an RSVP over capacity", async () => {
    const s1 = await signInStudent(world, 1)
    const s2 = await signInStudent(world, 2)
    const id = await create({ capacity: 1 })
    expect((await rsvpFor(s1.ctx, { eventId: id, answer: "Going" })).ok).toBe(
      true,
    )
    expect(await rsvpFor(s2.ctx, { eventId: id, answer: "Going" })).toEqual({
      ok: false,
      error: "Sorry, this event is full.",
    })
    expect((await rsvpFor(s2.ctx, { eventId: id, answer: "Maybe" })).ok).toBe(
      true,
    )
    // Changing one's own answer does not count against the limit.
    expect((await rsvpFor(s1.ctx, { eventId: id, answer: "Going" })).ok).toBe(
      true,
    )
    const detail = await eventDetail(world.admin, id)
    expect(detail?.counts).toMatchObject({ going: 1, maybe: 1 })
  })

  it("refuses an RSVP after the start", async () => {
    const s1 = await signInStudent(world, 1)
    const id = await create()
    await prisma.event.update({
      where: { id },
      data: { startsAt: new Date(Date.now() - 60_000) },
    })
    expect(await rsvpFor(s1.ctx, { eventId: id, answer: "Going" })).toEqual({
      ok: false,
      error: "This event has already started.",
    })
  })

  it("keeps a student outside the audience out", async () => {
    const outsider = await signInStudent(world, 2, world.otherBatchId)
    const id = await create({ audience: "Batch", audienceRef: world.batchId })
    expect(await listEvents(outsider.ctx)).toHaveLength(0)
    const r = await rsvpFor(outsider.ctx, { eventId: id, answer: "Going" })
    expect(r.ok).toBe(false)
    expect(await eventDetail(outsider.ctx, id)).toBeNull()
  })

  it("refuses attendance before the event day", async () => {
    const s1 = await signInStudent(world, 1)
    const id = await create()
    await rsvpFor(s1.ctx, { eventId: id, answer: "Going" })
    const r = await markEventAttendanceFor(world.admin, {
      eventId: id,
      userIds: [s1.ctx.viewer!.membershipId],
      attended: true,
    })
    expect(r).toEqual({
      ok: false,
      error: "Attendance opens on the day of the event.",
    })
  })
})
