import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import {
  createCourseFor,
  createProgrammeFor,
} from "@/server/modules/academics/courses"
import { createStudentFor } from "@/server/modules/students/students"
import { resetDb } from "@/test/db-reset"
import { makeMember } from "@/test/factories"
import {
  activeFeePlans,
  createFeePlanFor,
  deleteFeePlanFor,
  listFeePlans,
  updateFeePlanFor,
} from "./plans"

const plan = {
  name: "HNC Computing · PKR",
  currency: "PKR",
  admission: 25000,
  tuition: 300000,
  exam: 20000,
  scheduleId: "4",
  lateFee: 2000,
  graceDays: 7,
  active: true,
}

describe("fee plans", () => {
  let admin: Context
  let courseId: string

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
    courseId = c.data.id
  })

  async function addPlan(extra: Partial<typeof plan> = {}) {
    const res = await createFeePlanFor(admin, { ...plan, courseId, ...extra })
    if (!res.ok) throw new Error(res.error)
    return res.data.id
  }

  it("adds a plan for a course with its schedule steps and an audit row", async () => {
    const id = await addPlan()
    expect(await listFeePlans(admin)).toEqual([
      expect.objectContaining({
        id,
        course: "HNC Computing",
        courseCode: "HNC-COM",
        total: 345000,
        scheduleId: "4",
        invoices: 0,
      }),
    ])
    const row = await prisma.feePlan.findUniqueOrThrow({ where: { id } })
    expect(row.schedule).toMatchObject({ scheduleId: "4" })
    expect((row.schedule as { steps: unknown[] }).steps).toHaveLength(4)
    expect(
      await prisma.auditLog.findFirstOrThrow({
        where: { recordType: "fee_plan" },
      }),
    ).toMatchObject({
      summary: "Fee plan added: HNC Computing · PKR (PKR 345000)",
    })
  })

  it("refuses a plan with no price", async () => {
    const res = await createFeePlanFor(admin, {
      ...plan,
      courseId,
      admission: 0,
      tuition: 0,
      exam: 0,
    })
    expect(res).toMatchObject({
      ok: false,
      fieldErrors: { tuition: ["Enter the tuition fee (more than 0)."] },
    })
  })

  it("lets a used plan change only its name and active switch", async () => {
    const id = await addPlan()
    const s = await createStudentFor(admin, {
      name: "Ayesha Khan",
      fatherName: "Imran Khan",
      gender: "Female",
      dob: "2005-04-12",
      cnic: "34101-1234561-2",
      phone: "+92 300 1234567",
      email: "ayesha@example.com",
      address: "House 12",
      city: "Gujranwala",
      country: "Pakistan",
      guardianName: "",
      guardianRelation: "",
      guardianPhone: "",
      guardianEmail: "",
      parentPortal: false,
      courseId,
      batchId: "",
      notes: "",
    })
    if (!s.ok) throw new Error(s.error)
    await prisma.invoice.create({
      data: {
        tenantId: admin.tenantId,
        number: "INV-2090-0001",
        studentId: s.data.id,
        feePlanId: id,
        lines: [],
        subtotal: 345000,
        total: 345000,
        issuedOn: new Date("2090-09-01"),
      },
    })

    const priced = await updateFeePlanFor(admin, {
      ...plan,
      id,
      tuition: 320000,
    })
    expect(priced).toMatchObject({
      ok: false,
      error: expect.stringContaining("Invoices already use this plan"),
    })

    const renamed = await updateFeePlanFor(admin, {
      ...plan,
      id,
      name: "HNC Computing 2090",
      active: false,
    })
    expect(renamed.ok).toBe(true)
    expect(
      await prisma.feePlan.findUniqueOrThrow({ where: { id } }),
    ).toMatchObject({
      name: "HNC Computing 2090",
      active: false,
    })
    const kept = await deleteFeePlanFor(admin, { id })
    expect(!kept.ok && kept.error).toMatch(/Switch it off instead/)
  })

  it("deletes a plan no invoice uses", async () => {
    const id = await addPlan({ name: "Spare plan" })
    expect(await deleteFeePlanFor(admin, { id })).toMatchObject({ ok: true })
    expect(await prisma.feePlan.count({ where: { id } })).toBe(0)
  })

  it("does not offer inactive plans", async () => {
    const on = await addPlan()
    await addPlan({ name: "Old HNC price", active: false })
    expect((await activeFeePlans(admin, courseId)).map((p) => p.id)).toEqual([
      on,
    ])
  })

  it("lets accounts add plans but not the front desk", async () => {
    const accounts = await buildContext({
      authUserId: await makeMember("accounts"),
    })
    expect((await createFeePlanFor(accounts, { ...plan, courseId })).ok).toBe(
      true,
    )
    const desk = await buildContext({
      authUserId: await makeMember("front_desk"),
    })
    expect(
      await createFeePlanFor(desk, { ...plan, courseId, name: "Desk plan" }),
    ).toEqual({
      ok: false,
      error: "You don't have permission to do this.",
    })
    expect(await listFeePlans(desk)).toHaveLength(1)
  })
})
