import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { resetDb } from "@/test/db-reset"
import { makeMember } from "@/test/factories"
import {
  createCourseFor,
  createProgrammeFor,
  deleteCourseFor,
  deleteProgrammeFor,
  getCourse,
  listCourses,
  listProgrammes,
  updateCourseFor,
  updateProgrammeFor,
} from "./courses"
import { createBatchFor, createIntakeFor } from "./batches"

const programme = {
  level: 4,
  name: "BTEC Level 4 Higher National Certificate",
  short: "HNC",
  equivalent: "1st year of a Bachelor's degree",
  durationMonths: 12,
  progression: "HND",
}

describe("programmes and courses", () => {
  let admin: Context
  let programmeId: string

  beforeEach(async () => {
    await resetDb()
    await seed(prisma, "Seed@12345")
    admin = await buildContext({ authUserId: SEED_ACCOUNTS.superAdmin.id })
    const res = await createProgrammeFor(admin, programme)
    if (!res.ok) throw new Error(res.error)
    programmeId = res.data.id
  })

  const course = () => ({
    code: "hnc-bm",
    name: "HNC Business Management",
    programmeId,
    pathway: "Business Management",
    credits: "120",
    units: "Marketing\n\n  Accounting  \n",
    status: "Active",
  })

  it("adds a course under a programme and shows it everywhere", async () => {
    const res = await createCourseFor(admin, course())
    expect(res.ok).toBe(true)
    if (!res.ok) return

    expect(await listProgrammes(admin)).toEqual([
      expect.objectContaining({ short: "HNC", courses: 1 }),
    ])
    expect(await listCourses(admin)).toEqual([
      expect.objectContaining({
        code: "HNC-BM",
        programme: "HNC",
        units: 2,
        batches: 0,
      }),
    ])
    expect(await getCourse(admin, res.data.id)).toMatchObject({
      units: ["Marketing", "Accounting"],
      credits: 120,
      status: "Active",
      programme: { short: "HNC" },
      batches: [],
    })
    expect(await prisma.auditLog.count()).toBe(2)
  })

  it("refuses a repeated course code with a field error", async () => {
    await createCourseFor(admin, course())
    expect(await createCourseFor(admin, course())).toEqual({
      ok: false,
      error: "This course code is already used.",
      fieldErrors: { code: ["This course code is already used."] },
    })
    expect(await prisma.course.count()).toBe(1)
  })

  it("refuses a trainer and returns null for an unknown course", async () => {
    const trainer = await buildContext({
      authUserId: await makeMember("trainer"),
    })
    expect(await createCourseFor(trainer, course())).toMatchObject({
      ok: false,
      error: "You don't have permission to do this.",
    })
    expect(await getCourse(admin, "missing")).toBeNull()
  })

  it("needs a duration in months and stores it as text", async () => {
    expect(
      await createProgrammeFor(admin, {
        ...programme,
        name: "HND",
        durationMonths: "",
      }),
    ).toMatchObject({
      ok: false,
      fieldErrors: { durationMonths: ["Enter the duration in months."] },
    })
    expect(await listProgrammes(admin)).toEqual([
      expect.objectContaining({ duration: "12 months", durationMonths: 12 }),
    ])
  })

  it("refuses a second programme with the same name", async () => {
    expect(
      await createProgrammeFor(admin, {
        ...programme,
        name: programme.name.toUpperCase(),
      }),
    ).toMatchObject({
      ok: false,
      fieldErrors: { name: ["A programme with this name already exists."] },
    })
    expect(await prisma.programme.count()).toBe(1)
  })

  it("needs at least one credit", async () => {
    expect(
      await createCourseFor(admin, { ...course(), credits: "0" }),
    ).toMatchObject({
      ok: false,
      fieldErrors: { credits: ["Enter the credits (at least 1)."] },
    })
  })

  it("edits a programme, keeping names unique", async () => {
    const other = await createProgrammeFor(admin, {
      ...programme,
      name: "HND",
    })
    if (!other.ok) throw new Error(other.error)
    expect(
      await updateProgrammeFor(admin, {
        ...programme,
        id: other.data.id,
        name: programme.name,
      }),
    ).toMatchObject({ ok: false })
    expect(
      await updateProgrammeFor(admin, {
        ...programme,
        id: programmeId,
        durationMonths: 18,
      }),
    ).toMatchObject({ ok: true })
    expect(
      (await listProgrammes(admin)).find((p) => p.id === programmeId),
    ).toMatchObject({ duration: "18 months" })
  })

  it("deletes a programme only once it has no courses", async () => {
    const c = await createCourseFor(admin, course())
    if (!c.ok) throw new Error(c.error)
    expect(await deleteProgrammeFor(admin, { id: programmeId })).toMatchObject({
      ok: false,
      error: "This programme has 1 course. Delete or move them first.",
    })
    expect(await deleteCourseFor(admin, { id: c.data.id })).toMatchObject({
      ok: true,
    })
    expect(await deleteProgrammeFor(admin, { id: programmeId })).toMatchObject({
      ok: true,
    })
    expect(await prisma.programme.count()).toBe(0)
  })

  it("edits a course and archives one that has batches", async () => {
    const c = await createCourseFor(admin, course())
    if (!c.ok) throw new Error(c.error)
    const id = c.data.id
    const second = await createCourseFor(admin, { ...course(), code: "HNC-CS" })
    if (!second.ok) throw new Error(second.error)
    expect(
      await updateCourseFor(admin, { ...course(), id, code: "HNC-CS" }),
    ).toMatchObject({
      ok: false,
      fieldErrors: { code: ["This course code is already used."] },
    })
    expect(
      await updateCourseFor(admin, { ...course(), id, name: "HNC Business" }),
    ).toMatchObject({ ok: true })

    const intake = await createIntakeFor(admin, {
      name: "Fall 2090",
      start: "2090-09-21",
      end: "2091-09-20",
      isOpen: true,
    })
    if (!intake.ok) throw new Error(intake.error)
    const b = await createBatchFor(admin, {
      code: "B1",
      courseId: id,
      intakeId: intake.data.id,
      roomId: "",
      mode: "Full-time",
      capacity: "20",
      start: "2090-09-21",
      end: "2091-09-20",
    })
    if (!b.ok) throw new Error(b.error)
    expect(await deleteCourseFor(admin, { id })).toMatchObject({
      ok: false,
      error:
        "This course has 1 batch. Set it to Archived instead of deleting it.",
    })
    expect(
      await updateCourseFor(admin, { ...course(), id, status: "Archived" }),
    ).toMatchObject({ ok: true })
    expect(await getCourse(admin, id)).toMatchObject({
      name: "HNC Business Management",
      status: "Archived",
    })
  })
})
