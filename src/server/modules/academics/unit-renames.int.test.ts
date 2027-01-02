import { beforeEach, describe, expect, it } from "vitest"
import { prisma } from "@/server/db/prisma"
import { lmsWorld, UNIT_1, UNIT_2, type LmsWorld } from "@/test/lms-fixture"
import { updateCourseFor } from "./courses"

describe("renaming a course unit", () => {
  let world: LmsWorld

  const save = async (units: string[]) => {
    const c = await prisma.course.findUniqueOrThrow({
      where: { id: world.computing },
    })
    return updateCourseFor(world.admin, {
      id: c.id,
      code: c.code,
      name: c.name,
      programmeId: c.programmeId,
      pathway: c.pathway,
      credits: c.credits,
      units: units.join("\n"),
      status: "Active",
    })
  }

  beforeEach(async () => {
    world = await lmsWorld()
    const tenantId = world.admin.tenantId
    const ofBatch = { tenantId, batchId: world.batchId, unit: UNIT_1 }
    await prisma.lesson.create({
      data: {
        tenantId,
        courseId: world.computing,
        module: UNIT_1,
        position: 1,
        title: "Loops",
        type: "READING",
      },
    })
    await prisma.question.create({
      data: {
        tenantId,
        courseId: world.computing,
        unit: UNIT_1,
        type: "MULTIPLE_CHOICE",
        text: "Q",
        marks: 1,
      },
    })
    await prisma.syllabusTopic.create({
      data: {
        tenantId,
        courseId: world.computing,
        unit: UNIT_1,
        title: "For loops",
        sortOrder: 1,
      },
    })
    await prisma.assignment.create({
      data: {
        ...ofBatch,
        title: "Essay",
        instructions: "",
        dueAt: new Date(),
      },
    })
    await prisma.exam.create({
      data: {
        ...ofBatch,
        title: "Final",
        date: new Date(),
        startTime: "09:00",
        endTime: "10:00",
      },
    })
    await prisma.unitMarkSheet.create({ data: ofBatch })
    await prisma.resultSheet.create({ data: ofBatch })
  })

  const unitsInUse = async () => {
    const [lesson, question, topic, assignment, exam, marks, results] =
      await Promise.all([
        prisma.lesson.findFirstOrThrow(),
        prisma.question.findFirstOrThrow(),
        prisma.syllabusTopic.findFirstOrThrow(),
        prisma.assignment.findFirstOrThrow(),
        prisma.exam.findFirstOrThrow(),
        prisma.unitMarkSheet.findFirstOrThrow(),
        prisma.resultSheet.findFirstOrThrow(),
      ])
    return new Set([
      lesson.module,
      ...[question, topic, assignment, exam, marks, results].map((r) => r.unit),
    ])
  }

  it("moves everything to the new name, also when the order changes", async () => {
    expect(await save([UNIT_2, "Unit 1 Coding"])).toMatchObject({ ok: true })
    expect([...(await unitsInUse())]).toEqual(["Unit 1 Coding"])
    const log = await prisma.auditLog.findFirst({
      where: { recordType: "course", action: "update" },
      orderBy: { createdAt: "desc" },
    })
    expect(log?.summary).toContain("is now “Unit 1 Coding”")
  })

  it("renames by place when another unit is replaced at the same time", async () => {
    expect(await save(["Unit A", "Unit B"])).toMatchObject({ ok: true })
    expect([...(await unitsInUse())]).toEqual(["Unit A"])
  })

  it("keeps a unit with work, and lets an empty one go", async () => {
    expect(await save([UNIT_2])).toMatchObject({
      ok: false,
      error: expect.stringContaining("still has 1 lesson, 1 question"),
    })
    expect([...(await unitsInUse())]).toEqual([UNIT_1])
    expect(await save([UNIT_1])).toMatchObject({ ok: true })
    expect(await save([UNIT_1, "Unit 3 Security"])).toMatchObject({ ok: true })
  })

  it("does not take a name that has older marks of its own", async () => {
    await prisma.unitMarkSheet.create({
      data: {
        tenantId: world.admin.tenantId,
        batchId: world.batchId,
        unit: "Old name",
      },
    })
    expect(await save(["Old name", UNIT_2])).toMatchObject({
      ok: false,
      error: expect.stringContaining("older marks"),
    })
  })
})
