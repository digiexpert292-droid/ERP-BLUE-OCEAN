import { beforeEach, describe, expect, it } from "vitest"
import { campusToday } from "@/lib/time"
import type { Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { giveStaffLoginFor, getStaffMember } from "@/server/modules/staff/staff"
import { preparePayrollFor } from "./payroll"
import { personHr } from "./person"
import {
  addStaff,
  addStaffWithoutLogin,
  addTrainer,
  hrWorld,
} from "./test-world"

describe("a person's HR on their profile", () => {
  let admin: Context

  beforeEach(async () => {
    admin = await hrWorld()
  })

  it("shows leave balances and nothing else yet for a new joiner", async () => {
    const sara = await addStaff(admin, "Sara Malik")
    const hr = await personHr(admin, sara.userId)
    expect(hr).toMatchObject({ attendance: [], leave: [], payslips: [] })
    expect(hr?.balances.map((b) => b.type)).toContain("Annual")
    expect(await personHr(admin, null)).toBeNull()
  })

  it("pays a full-time trainer a monthly salary", async () => {
    const t = await addTrainer(admin, "Kamran Ali", {
      type: "Full-time",
      salary: 120000,
    })
    const month = campusToday().slice(0, 7)
    const run = await preparePayrollFor(admin, { month })
    expect(run.ok).toBe(true)
    const slip = await prisma.payslip.findFirstOrThrow({
      where: { userId: t.userId },
    })
    expect(slip.payBasis).toBe("MONTHLY")
    expect(Number(slip.basic)).toBeGreaterThan(0)
  })

  it("gives a record-only staff member a login, once", async () => {
    const { id } = await addStaffWithoutLogin(admin, "Akram Guard")
    expect(await getStaffMember(admin, id)).toMatchObject({ noLogin: true })

    expect(
      (await giveStaffLoginFor(admin, { id, role: "front_desk" })).ok,
    ).toBe(true)
    const member = await getStaffMember(admin, id)
    expect(member).toMatchObject({ noLogin: false, status: "Invited" })

    const again = await giveStaffLoginFor(admin, { id, role: "front_desk" })
    expect(!again.ok && again.error).toMatch(/already has a login/)
  })
})
