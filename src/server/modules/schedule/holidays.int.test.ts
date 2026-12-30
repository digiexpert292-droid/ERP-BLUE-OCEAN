import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { sessionDates } from "@/lib/schedule-rules"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import {
  createBatchFor,
  createIntakeFor,
} from "@/server/modules/academics/batches"
import {
  createCourseFor,
  createProgrammeFor,
} from "@/server/modules/academics/courses"
import { resetDb } from "@/test/db-reset"
import { makeMember } from "@/test/factories"
import { addLead } from "@/test/lead-trainer"
import {
  addHolidayFor,
  deleteHolidayFor,
  listHolidays,
  updateHolidayFor,
} from "./holidays"
import { createSlotFor } from "./slots"

const START = "2090-09-21"
const END = "2091-09-20"
const mondays = sessionDates({
  from: START,
  until: END,
  day: "Mon",
  holidays: new Set(),
})

describe("holidays", () => {
  let admin: Context
  let batchId: string

  beforeEach(async () => {
    await resetDb()
    await seed(prisma, "Seed@12345")
    admin = await buildContext({ authUserId: SEED_ACCOUNTS.superAdmin.id })
    const p = await createProgrammeFor(admin, {
      level: 4,
      name: "HNC",
      short: "HNC",
      equivalent: "",
      durationMonths: 12,
      progression: "",
    })
    if (!p.ok) throw new Error(p.error)
    const c = await createCourseFor(admin, {
      code: "HNC-COM",
      name: "HNC Computing",
      programmeId: p.data.id,
      pathway: "Computing",
      credits: 120,
      units: "",
      status: "Active",
    })
    if (!c.ok) throw new Error(c.error)
    const i = await createIntakeFor(admin, {
      name: "Fall 2090",
      start: START,
      end: END,
      isOpen: true,
    })
    if (!i.ok) throw new Error(i.error)
    const b = await createBatchFor(admin, {
      code: "C1",
      courseId: c.data.id,
      intakeId: i.data.id,
      roomId: "",
      mode: "Full-time",
      capacity: 25,
      start: START,
      end: END,
    })
    if (!b.ok) throw new Error(b.error)
    batchId = b.data.id
    await addLead(admin, 1, batchId)
  })

  const slot = (day = "Mon") => ({
    batchId,
    day,
    start: "09:00",
    end: "11:00",
    roomId: "",
  })

  it("cancels that day's classes with the holiday as the reason", async () => {
    await createSlotFor(admin, slot())
    const res = await addHolidayFor(admin, {
      date: mondays[2],
      name: "Quaid Day",
    })
    expect(res).toMatchObject({ ok: true, data: { cancelled: 1 } })

    const cancelled = await prisma.classSession.findMany({
      where: { status: "CANCELLED" },
    })
    expect(cancelled).toHaveLength(1)
    expect(cancelled[0]).toMatchObject({ cancelReason: "Holiday: Quaid Day" })
    expect(cancelled[0]!.startsAt.toISOString().slice(0, 10)).toBe(mondays[2])
    expect(await listHolidays(admin)).toEqual([
      expect.objectContaining({
        date: mondays[2],
        name: "Quaid Day",
        past: false,
      }),
    ])
  })

  it("renames a holiday and moves it, cancelling the new day's class", async () => {
    await createSlotFor(admin, slot())
    const added = await addHolidayFor(admin, { date: mondays[2], name: "Eid" })
    if (!added.ok) throw new Error(added.error)

    const renamed = await updateHolidayFor(admin, {
      id: added.data.id,
      date: mondays[2],
      name: "Eid ul Fitr",
    })
    expect(renamed).toMatchObject({ ok: true, data: { cancelled: 0 } })

    const moved = await updateHolidayFor(admin, {
      id: added.data.id,
      date: mondays[3],
      name: "Eid ul Fitr",
    })
    expect(moved).toMatchObject({ ok: true, data: { cancelled: 1 } })
    expect(await listHolidays(admin)).toEqual([
      expect.objectContaining({ date: mondays[3], name: "Eid ul Fitr" }),
    ])
  })

  it("refuses a date that is already a holiday", async () => {
    await addHolidayFor(admin, { date: mondays[2], name: "Quaid Day" })
    expect(
      await addHolidayFor(admin, { date: mondays[2], name: "Again" }),
    ).toMatchObject({
      ok: false,
      fieldErrors: { date: ["This date is already a holiday."] },
    })
  })

  it("is skipped by a slot added later; removing it keeps cancelled classes", async () => {
    const added = await addHolidayFor(admin, { date: mondays[3], name: "Eid" })
    if (!added.ok) throw new Error(added.error)
    const res = await createSlotFor(admin, slot())
    expect(res).toMatchObject({
      ok: true,
      data: { sessions: mondays.length - 1 },
    })

    expect(await deleteHolidayFor(admin, { id: added.data.id })).toMatchObject({
      ok: true,
    })
    expect(await listHolidays(admin)).toEqual([])
    expect(await prisma.classSession.count()).toBe(mondays.length - 1)
  })

  it("refuses a trainer", async () => {
    const trainer = await buildContext({
      authUserId: await makeMember("trainer"),
    })
    expect(
      await addHolidayFor(trainer, { date: mondays[2], name: "Quaid Day" }),
    ).toMatchObject({
      ok: false,
      error: "You don't have permission to do this.",
    })
  })
})
