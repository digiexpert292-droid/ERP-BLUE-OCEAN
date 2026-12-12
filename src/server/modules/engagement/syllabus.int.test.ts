import { beforeEach, describe, expect, it } from "vitest"
import { addDays, campusToday, startOfWeek } from "@/lib/time"
import { prisma } from "@/server/db/prisma"
import {
  lmsWorld,
  signInTrainer,
  UNIT_1,
  UNIT_2,
  type LmsWorld,
} from "@/test/lms-fixture"
import {
  saveLessonPlanFor,
  saveSyllabusFor,
  syllabusCoverage,
} from "./syllabus"

describe("syllabus and lesson plans", () => {
  let world: LmsWorld
  const week = startOfWeek(campusToday())

  beforeEach(async () => {
    world = await lmsWorld()
    await prisma.batch.updateMany({
      data: {
        startDate: new Date(`${addDays(campusToday(), -30)}T00:00:00Z`),
      },
    })
    const r = await saveSyllabusFor(world.admin, {
      courseId: world.computing,
      unit: UNIT_1,
      topics: ["Variables", "Loops", "Functions", "Arrays"],
    })
    if (!r.ok) throw new Error(r.error)
  })

  const plan = (ctx = world.admin, extra = {}) =>
    saveLessonPlanFor(ctx, {
      batchId: world.batchId,
      weekStart: week,
      topics: ["Variables", "Loops"],
      taught: ["Variables"],
      notes: "",
      ...extra,
    })

  it("refuses a unit that is not on the course", async () => {
    expect(
      await saveSyllabusFor(world.admin, {
        courseId: world.computing,
        unit: "Unit 9 Robotics",
        topics: ["A"],
      }),
    ).toMatchObject({ ok: false })
  })

  it("refuses removing a planned topic but keeps renames of others", async () => {
    expect(await plan()).toMatchObject({ ok: true })
    expect(
      await saveSyllabusFor(world.admin, {
        courseId: world.computing,
        unit: UNIT_1,
        topics: ["Loops", "Functions", "Arrays"],
      }),
    ).toMatchObject({ ok: false })
    expect(
      await saveSyllabusFor(world.admin, {
        courseId: world.computing,
        unit: UNIT_1,
        topics: ["Variables", "Loops", "Functions and scope", "Arrays"],
      }),
    ).toMatchObject({ ok: true })
    const [card] = await syllabusCoverage(world.admin)
    expect(card!.all).toMatchObject({ taught: 1, total: 4 })
  })

  it("keeps trainers to their batches and the switch", async () => {
    const off = await signInTrainer(world, { "lessons.manage": false })
    expect(await plan(off)).toMatchObject({ ok: false })
    await prisma.userSwitch.deleteMany()
    await prisma.userSwitch.create({
      data: {
        tenantId: world.admin.tenantId,
        userId: off.viewer!.membershipId,
        key: "lessons.manage",
        enabled: true,
      },
    })
    expect(await plan(off)).toMatchObject({ ok: true })
    expect(
      await saveLessonPlanFor(off, {
        batchId: world.otherBatchId,
        weekStart: week,
        topics: [],
        taught: [],
        notes: "",
      }),
    ).toMatchObject({ ok: false })
  })

  it("refuses topics from another course or not planned", async () => {
    await saveSyllabusFor(world.admin, {
      courseId: world.business,
      unit: UNIT_2,
      topics: ["Marketing"],
    })
    expect(
      await plan(world.admin, { topics: ["Marketing"], taught: [] }),
    ).toMatchObject({
      ok: false,
    })
    expect(
      await plan(world.admin, { topics: ["Loops"], taught: ["Variables"] }),
    ).toMatchObject({ ok: false })
  })
})
