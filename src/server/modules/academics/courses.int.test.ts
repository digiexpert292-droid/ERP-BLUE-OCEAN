import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { resetDb } from "@/test/db-reset"
import { makeMember } from "@/test/factories"
import {
  createCourseFor,
  createProgrammeFor,
  getCourse,
  listCourses,
  listProgrammes,
} from "./courses"

const programme = {
  level: 4,
  name: "BTEC Level 4 Higher National Certificate",
  short: "HNC",
  equivalent: "1st year of a Bachelor's degree",
  duration: "1 year",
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
})
