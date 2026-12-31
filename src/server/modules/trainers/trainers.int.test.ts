import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import {
  createBatchFor,
  createIntakeFor,
  getBatch,
} from "@/server/modules/academics/batches"
import {
  createCourseFor,
  createProgrammeFor,
} from "@/server/modules/academics/courses"
import { resetDb } from "@/test/db-reset"
import { makeAccount, makeMember } from "@/test/factories"
import {
  assignTrainerFor,
  createTrainerFor,
  getOwnTrainer,
  getTrainer,
  listTrainers,
  setTrainerSwitchesFor,
  unassignTrainerFor,
  updateTrainerFor,
} from "./trainers"

const details = {
  name: "Usman Tariq",
  email: "Usman@example.com",
  phone: "+92 300 1234567",
  type: "Visiting",
  qualification: "MS Computer Science",
  subjects: "Programming, Databases",
  ratePerHour: "2500",
  monthlySalary: "",
  city: "Lahore",
}

describe("trainers", () => {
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
      start: "2090-09-21",
      end: "2091-09-20",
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
      start: "2090-09-21",
      end: "2091-09-20",
    })
    if (!b.ok) throw new Error(b.error)
    batchId = b.data.id
  })

  async function addTrainer(extra: Record<string, unknown> = {}) {
    const res = await createTrainerFor(admin, {
      ...details,
      switches: { "attendance.take": true },
      batchIds: [],
      ...extra,
    })
    if (!res.ok) throw new Error(res.error)
    return res.data.id
  }

  it("adds a trainer as an invited login with switches and a batch", async () => {
    const id = await addTrainer({ batchIds: [batchId] })

    const login = await prisma.user.findFirstOrThrow({
      where: { email: "usman@example.com" },
    })
    expect(login).toMatchObject({ status: "INVITED", authUserId: null })
    expect(
      (await prisma.role.findUniqueOrThrow({ where: { id: login.roleId } }))
        .key,
    ).toBe("trainer")
    expect(
      await prisma.userSwitch.count({ where: { userId: login.id } }),
    ).toBeGreaterThan(1)

    expect(await listTrainers(admin)).toEqual([
      expect.objectContaining({
        name: "Usman Tariq",
        status: "Invited",
        batches: "C1",
        batchCount: 1,
      }),
    ])
    expect(await getTrainer(admin, id)).toMatchObject({
      type: "Visiting",
      ratePerHour: 2500,
      switches: { "attendance.take": true },
      batches: [{ code: "C1", isMain: true, coTrained: false }],
    })
    expect(await getBatch(admin, batchId)).toMatchObject({
      trainers: [{ name: "Usman Tariq", isMain: true }],
    })
  })

  it("keeps a monthly salary for a full-time trainer only", async () => {
    expect(
      (
        await createTrainerFor(admin, {
          ...details,
          type: "Full-time",
          switches: {},
          batchIds: [],
        })
      ).ok,
    ).toBe(false)
    const id = await addTrainer({ type: "Full-time", monthlySalary: "90000" })
    expect(await getTrainer(admin, id)).toMatchObject({
      type: "Full-time",
      monthlySalary: 90000,
    })

    const res = await updateTrainerFor(admin, {
      ...details,
      id,
      monthlySalary: "90000",
      status: "Active",
    })
    expect(res.ok).toBe(true)
    expect(await getTrainer(admin, id)).toMatchObject({
      type: "Visiting",
      monthlySalary: null,
    })
  })

  it("refuses an email or phone that already has a login", async () => {
    await addTrainer()
    expect(
      await createTrainerFor(admin, {
        ...details,
        email: "new@example.com",
        switches: {},
        batchIds: [],
      }),
    ).toMatchObject({
      ok: false,
      fieldErrors: { phone: ["Someone here already uses this phone."] },
    })
    expect(
      await createTrainerFor(admin, { ...details, switches: {}, batchIds: [] }),
    ).toMatchObject({
      ok: false,
      fieldErrors: { email: ["Someone here already uses this email."] },
    })
    expect(
      await createTrainerFor(admin, {
        ...details,
        email: SEED_ACCOUNTS.superAdmin.email,
        switches: {},
        batchIds: [],
      }),
    ).toMatchObject({
      ok: false,
      fieldErrors: { email: ["Someone here already uses this email."] },
    })
  })

  it("edits a trainer and turns the login off when inactive", async () => {
    const id = await addTrainer()
    const res = await updateTrainerFor(admin, {
      ...details,
      id,
      city: "Madrid",
      status: "Inactive",
    })
    expect(res.ok).toBe(true)
    expect(await getTrainer(admin, id)).toMatchObject({
      city: "Madrid",
      status: "Inactive",
    })
    expect(
      await prisma.user.findFirstOrThrow({
        where: { email: "usman@example.com" },
      }),
    ).toMatchObject({ status: "DEACTIVATED" })
  })

  it("saves permission switches", async () => {
    const id = await addTrainer()
    await setTrainerSwitchesFor(admin, {
      trainerId: id,
      switches: { "attendance.take": false, unknown: true },
    })
    const profile = await getTrainer(admin, id)
    expect(profile?.switches["attendance.take"]).toBe(false)
    expect(profile?.switches).not.toHaveProperty("unknown")
  })

  it("lets HR add a trainer but not choose or change permissions", async () => {
    const hr = await buildContext({ authUserId: await makeMember("hr") })
    const res = await createTrainerFor(hr, {
      ...details,
      switches: { "results.publish": true },
      batchIds: [],
    })
    if (!res.ok) throw new Error(res.error)
    expect(
      await setTrainerSwitchesFor(hr, {
        trainerId: res.data.id,
        switches: { "results.publish": true },
      }),
    ).toMatchObject({
      ok: false,
      error: "You don't have permission to do this.",
    })
    expect(
      (await getTrainer(admin, res.data.id))?.switches["results.publish"],
    ).toBe(false)
  })

  it("assigns co-trainers and passes the main role on when the main one leaves", async () => {
    const first = await addTrainer({ batchIds: [batchId] })
    const second = await addTrainer({
      email: "sara@example.com",
      name: "Sara Ali",
      phone: "+92 301 7654321",
    })

    expect(
      await assignTrainerFor(admin, { batchId, trainerId: second }),
    ).toMatchObject({ ok: true })
    expect(
      await assignTrainerFor(admin, { batchId, trainerId: second }),
    ).toMatchObject({
      ok: false,
      fieldErrors: { trainerId: ["This trainer already teaches the batch."] },
    })
    expect((await getTrainer(admin, second))?.batches[0]).toMatchObject({
      isMain: false,
      coTrained: true,
    })

    await unassignTrainerFor(admin, { batchId, trainerId: first })
    expect(await getBatch(admin, batchId)).toMatchObject({
      trainers: [{ name: "Sara Ali", isMain: true }],
    })
  })

  it("refuses a front desk member", async () => {
    const frontDesk = await buildContext({
      authUserId: await makeMember("front_desk"),
    })
    expect(
      await createTrainerFor(frontDesk, {
        ...details,
        switches: {},
        batchIds: [],
      }),
    ).toMatchObject({
      ok: false,
      error: "You don't have permission to do this.",
    })
  })

  it("shows a signed-in trainer their own record only", async () => {
    await addTrainer({ batchIds: [batchId] })
    const account = await makeAccount("usman@example.com")
    await prisma.user.updateMany({
      where: { email: "usman@example.com" },
      data: { authUserId: account.id, status: "ACTIVE" },
    })
    const me = await buildContext({ authUserId: account.id })
    expect(await getOwnTrainer(me)).toMatchObject({
      name: "Usman Tariq",
      status: "Active",
      batches: [{ code: "C1" }],
    })
    expect(await getOwnTrainer(admin)).toBeNull()
  })
})
