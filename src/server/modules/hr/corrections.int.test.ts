import { beforeEach, describe, expect, it } from "vitest"
import { addDays, campusInstant, campusToday } from "@/lib/time"
import type { Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { getStaffMember, updateStaffFor } from "@/server/modules/staff/staff"
import { lmsWorld, type LmsWorld } from "@/test/lms-fixture"
import { attendanceMonth, correctAttendanceFor } from "./attendance"
import { deleteContractFor, listContracts, saveContractFor } from "./contracts"
import {
  decideStaffDocumentFor,
  deleteStaffDocumentFor,
  staffDocuments,
} from "./home"
import {
  applyLeaveFor,
  decideLeaveFor,
  endLeaveFor,
  leaveBalances,
  recordLeaveFor,
} from "./leave"
import {
  approvePayrollFor,
  markPayrollPaidFor,
  payrollRun,
  preparePayrollFor,
  reopenPayrollFor,
} from "./payroll"
import {
  addStaff,
  addStaffWithoutLogin,
  addTrainer,
  must,
  type Person,
} from "./test-world"

// Pay that used to go wrong, and the HR actions that set it right.
// November 2026 has 25 working days (Mon–Sat); salary ÷ 26 is one day.

const NOV = "2026-11"
const DEC = "2026-12"

describe("hr corrections", () => {
  let world: LmsWorld
  let admin: Context
  let hr: Person
  let sara: Person

  beforeEach(async () => {
    delete process.env.BREVO_API_KEY
    delete process.env.INNGEST_EVENT_KEY
    world = await lmsWorld()
    admin = world.admin
    hr = await addStaff(admin, "Hina Shah", { role: "hr", salary: 80000 })
    sara = await addStaff(admin, "Sara Malik", { salary: 52000 })
  })

  const terms = (userId: string, extra: Record<string, unknown> = {}) => ({
    userId,
    kind: "Permanent",
    designation: "Officer",
    startDate: "2026-02-01",
    payBasis: "Monthly",
    salary: 52000,
    leavePolicy: { annual: 18, casual: 10, sick: 8 },
    ...extra,
  })
  const prepare = async (month = NOV) =>
    must(await preparePayrollFor(admin, { month }))
  const pay = async (month = NOV) => {
    await prepare(month)
    must(await approvePayrollFor(admin, { month }))
    must(await markPayrollPaidFor(admin, { month, paidOn: campusToday() }))
  }
  const slipOf = async (userId: string, month = NOV) =>
    (await payrollRun(admin, month))!.payslips.find(
      (p) => p.employeeId === userId,
    )
  const mark = async (date: string, status: string, userId = sara.userId) =>
    must(
      await correctAttendanceFor(admin, {
        userId,
        date,
        status,
        note: "Told HR by phone",
      }),
    )
  const edit = async (
    extra: Record<string, unknown>,
    by = admin,
    who = sara,
  ) => {
    const s = (await getStaffMember(admin, who.recordId))!
    return updateStaffFor(by, {
      id: s.id,
      name: s.name,
      designation: s.designation,
      department: s.department,
      email: s.email,
      phone: s.phone,
      joined: s.form.joined,
      contractEnd: s.form.contractEnd,
      salary: s.form.salary,
      status: s.form.employment,
      ...extra,
    })
  }

  it("pays someone who left until their last working day, then no more", async () => {
    // 2–14 Nov: 12 of the month's 25 working days.
    must(await edit({ status: "Inactive", leftOn: "2026-11-14" }))
    await prepare()
    const slip = await slipOf(sara.userId)
    expect(slip).toMatchObject({ gross: (52000 * 12) / 25, to: "2026-11-14" })
    expect(slip!.earnings[0]!.label).toBe("Basic salary (until 14 Nov)")
    await prepare(DEC)
    expect(await slipOf(sara.userId, DEC)).toBeUndefined()
  })

  it("checks the last working day, and never brings back old leavers", async () => {
    expect(
      await edit({
        status: "Inactive",
        leftOn: addDays(campusToday(), 1),
      }),
    ).toMatchObject({ ok: false })
    expect(
      await edit({ status: "Inactive", leftOn: "2025-01-01" }),
    ).toMatchObject({ ok: false })
    // Left before this date was kept: editing them must not pay them again.
    await prisma.staffMember.update({
      where: { id: sara.recordId },
      data: { status: "INACTIVE" },
    })
    must(await edit({ designation: "Former officer", leftOn: "" }))
    await prepare()
    expect(await slipOf(sara.userId)).toBeUndefined()
    // Back again: the day is cleared.
    must(await edit({ status: "Inactive", leftOn: "2026-11-14" }))
    must(await edit({ status: "Active" }))
    expect((await getStaffMember(admin, sara.recordId))!.form.leftOn).toBe("")
  })

  it("stops at an ended contract and holds approval until it is settled", async () => {
    must(
      await saveContractFor(
        admin,
        terms(sara.userId, { kind: "Fixed term", endDate: "2026-08-31" }),
      ),
    )
    await prepare()
    expect(await slipOf(sara.userId)).toBeUndefined()
    expect((await payrollRun(admin, NOV))!.ended).toMatchObject([
      { name: "Sara Malik", end: "2026-08-31" },
    ])
    expect(await approvePayrollFor(admin, { month: NOV })).toMatchObject({
      ok: false,
      error: expect.stringContaining("Sara Malik"),
    })
    must(
      await saveContractFor(
        admin,
        terms(sara.userId, { startDate: "2026-09-01" }),
      ),
    )
    await prepare()
    expect((await slipOf(sara.userId))?.gross).toBe(52000)
    must(await approvePayrollFor(admin, { month: NOV }))
  })

  it("deducts absent and half days, but not on leave, Sundays or holidays", async () => {
    await prisma.holiday.create({
      data: {
        tenantId: admin.tenantId,
        date: new Date("2026-11-09"),
        name: "Iqbal Day",
      },
    })
    must(
      await recordLeaveFor(admin, {
        userId: sara.userId,
        type: "Sick",
        from: "2026-11-03",
        to: "2026-11-03",
        reason: "Fever",
      }),
    )
    for (const d of ["02", "03", "08", "09"])
      await mark(`2026-11-${d}`, "Absent")
    await mark("2026-11-04", "Half day")
    await prepare()
    const slip = (await slipOf(sara.userId))!
    // 1.5 days at 2,000 a day.
    expect(slip.deductions).toContainEqual(
      expect.objectContaining({ label: "Absent 1.5 days", amount: 3000 }),
    )
    expect(slip.net).toBe(52000 - 3000 - slip.tax)
  })

  it("keeps HR away from their own pay, and lets an admin do it", async () => {
    const own = terms(hr.userId, { salary: 900000 })
    expect(await saveContractFor(hr.ctx, own)).toMatchObject({
      ok: false,
      error: expect.stringContaining("your own contract"),
    })
    expect(await edit({ salary: "900000" }, hr.ctx, hr)).toMatchObject({
      ok: false,
      error: expect.stringContaining("your own salary"),
    })
    expect(
      await correctAttendanceFor(hr.ctx, {
        userId: hr.userId,
        date: "2026-11-02",
        status: "Present",
        note: "I was here",
      }),
    ).toMatchObject({ ok: false })
    must(await preparePayrollFor(hr.ctx, { month: NOV }))
    expect((await payrollRun(hr.ctx, NOV))!.ownRun).toBe(true)
    expect(await approvePayrollFor(hr.ctx, { month: NOV })).toMatchObject({
      ok: false,
      error: expect.stringContaining("Ask an admin"),
    })
    must(await saveContractFor(admin, { ...own, salary: 85000 }))
    must(await saveContractFor(hr.ctx, terms(sara.userId)))
    must(await approvePayrollFor(admin, { month: NOV }))
  })

  it("settles unpaid leave and absences of a paid month in the next, once", async () => {
    await mark("2026-11-02", "Absent")
    await pay()
    must(
      await recordLeaveFor(admin, {
        userId: sara.userId,
        type: "Unpaid",
        from: "2026-11-05",
        to: "2026-11-07",
        reason: "Family matter",
      }),
    )
    await prepare(DEC)
    const late = {
      label: "November 2026: unpaid or absent 3 days",
      amount: 6000,
    }
    expect((await slipOf(sara.userId, DEC))!.deductions).toContainEqual(
      expect.objectContaining(late),
    )
    // Preparing again does not count it twice; nor does the month after.
    await pay(DEC)
    expect(
      (await slipOf(sara.userId, DEC))!.deductions.filter((l) => l.forMonth),
    ).toHaveLength(1)
    const jan = campusToday().slice(0, 7)
    await prepare(jan)
    expect(
      (await slipOf(sara.userId, jan))!.deductions.filter((l) => l.forMonth),
    ).toEqual([])
  })

  it("gives days back when unpaid leave of a paid month is cancelled", async () => {
    const { id } = must(
      await recordLeaveFor(admin, {
        userId: sara.userId,
        type: "Unpaid",
        from: "2026-11-05",
        to: "2026-11-07",
        reason: "Family matter",
      }),
    )
    await pay()
    must(
      await endLeaveFor(admin, {
        id,
        lastDay: "2026-11-05",
        note: "Came back early",
      }),
    )
    await prepare(DEC)
    expect((await slipOf(sara.userId, DEC))!.earnings).toContainEqual(
      expect.objectContaining({
        label: "November 2026: 2 days paid back",
        amount: 4000,
      }),
    )
  })

  it("pays a visiting trainer for classes completed after the month was paid", async () => {
    const usman = await addTrainer(admin, "Usman Tariq", { rate: 2500 })
    const teach = (day: string, hours: number) =>
      prisma.classSession.create({
        data: {
          tenantId: admin.tenantId,
          batchId: world.batchId,
          trainerId: usman.recordId,
          startsAt: campusInstant(day, "10:00"),
          endsAt: campusInstant(day, `${10 + hours}:00`),
          topic: "Class",
          status: "COMPLETED",
        },
      })
    await teach("2026-11-10", 4)
    await pay()
    await teach("2026-11-25", 3)
    await prepare(DEC)
    const slip = (await slipOf(usman.userId, DEC))!
    expect(slip).toMatchObject({ gross: 7500, tax: 750, net: 6750 })
    expect(slip.earnings[1]!.label).toBe("November 2026: 3 h more × 2,500")
    await pay(DEC)
    const jan = campusToday().slice(0, 7)
    await prepare(jan)
    expect(await slipOf(usman.userId, jan)).toBeUndefined()
  })

  it("does not charge absences for months paid before they counted", async () => {
    await pay()
    // As older payslips are stored: no count of the days off.
    await prisma.payslip.updateMany({ data: { adjustments: [] } })
    await mark("2026-11-02", "Absent")
    await prepare(DEC)
    expect(
      (await slipOf(sara.userId, DEC))!.deductions.some((l) => l.forMonth),
    ).toBe(false)
  })

  it("corrects and deletes a wrong contract", async () => {
    const wrong = must(
      await saveContractFor(
        admin,
        terms(sara.userId, { salary: 1_500_000, startDate: "2026-06-01" }),
      ),
    )
    must(
      await saveContractFor(
        hr.ctx,
        terms(sara.userId, {
          id: wrong.id,
          salary: 150_000,
          startDate: "2026-05-01",
        }),
      ),
    )
    await prepare()
    expect((await slipOf(sara.userId))?.gross).toBe(150_000)
    const row = (await listContracts(admin)).find(
      (r) => r.userId === sara.userId,
    )!
    expect(row.history).toMatchObject([{ id: wrong.id, use: "In force" }])
    // The profile shows what payroll uses, and its form can't override it.
    must(await edit({ salary: "1" }))
    await prepare()
    expect((await slipOf(sara.userId))?.gross).toBe(150_000)
    expect(await deleteContractFor(hr.ctx, { id: wrong.id })).toMatchObject({
      ok: false,
    })
    must(await deleteContractFor(admin, { id: wrong.id }))
    await prepare()
    expect((await slipOf(sara.userId))?.gross).toBe(52000)
  })

  it("shows leave and holidays in the register, and corrects an earlier day", async () => {
    await prisma.holiday.create({
      data: {
        tenantId: admin.tenantId,
        date: new Date("2026-11-09"),
        name: "Iqbal Day",
      },
    })
    must(
      await recordLeaveFor(hr.ctx, {
        userId: sara.userId,
        type: "Casual",
        from: "2026-11-07",
        to: "2026-11-10",
        reason: "Wedding",
      }),
    )
    must(
      await correctAttendanceFor(hr.ctx, {
        userId: sara.userId,
        date: "2026-11-12",
        status: "Present",
        checkIn: "09:00",
        checkOut: "17:00",
        note: "Forgot to check out",
      }),
    )
    const row = (await attendanceMonth(admin, NOV)).find(
      (r) => r.userId === sara.userId,
    )!
    // The 8th is a Sunday.
    expect(row.days).toEqual({
      "2026-11-07": "On leave",
      "2026-11-09": "Holiday",
      "2026-11-10": "On leave",
      "2026-11-12": "Present",
    })
    expect(row).toMatchObject({ onLeave: 2, present: 1, hoursWorked: 8 })
    expect(row.times["2026-11-12"]).toEqual({ in: "09:00", out: "17:00" })
  })

  it("tells HR and admins about a new request, not the person asking", async () => {
    must(
      await applyLeaveFor(hr.ctx, {
        type: "Casual",
        from: "2026-11-05",
        to: "2026-11-05",
        reason: "Errand",
      }),
    )
    const told = await prisma.notification.findMany({
      where: { type: "Leave" },
      select: { userId: true, link: true },
    })
    expect(told.map((n) => n.userId)).toEqual([admin.viewer!.membershipId])
    expect(told[0]!.link).toBe("/admin/hr/leave")
  })

  it("enters leave for staff without a login, never for oneself", async () => {
    await addStaffWithoutLogin(admin, "Gul Khan")
    const gul = await prisma.user.findFirstOrThrow({
      where: { email: "gul.khan@example.com" },
    })
    const leave = {
      type: "Casual",
      from: "2026-11-05",
      to: "2026-11-06",
      reason: "Went home",
    }
    must(await recordLeaveFor(hr.ctx, { ...leave, userId: gul.id }))
    expect(
      await prisma.leaveRequest.findFirstOrThrow({ where: { userId: gul.id } }),
    ).toMatchObject({ status: "APPROVED", decidedById: hr.userId })
    expect(
      await recordLeaveFor(hr.ctx, { ...leave, userId: gul.id }),
    ).toMatchObject({ ok: false })
    expect(
      await recordLeaveFor(hr.ctx, { ...leave, userId: hr.userId }),
    ).toMatchObject({ ok: false })
    expect(
      await recordLeaveFor(sara.ctx, { ...leave, userId: gul.id }),
    ).toMatchObject({ ok: false })
  })

  it("lets HR cancel approved leave that has started, and returns the days", async () => {
    const day = `${campusToday().slice(0, 4)}-01-01`
    const { id, days } = must(
      await applyLeaveFor(sara.ctx, {
        type: "Casual",
        from: day,
        to: addDays(day, 5),
        reason: "Trip",
      }),
    )
    must(await decideLeaveFor(hr.ctx, { id, status: "APPROVED" }))
    const taken = async () =>
      (await leaveBalances(sara.ctx)).find((b) => b.type === "Casual")!.taken
    expect(await taken()).toBe(days)
    expect(
      await endLeaveFor(hr.ctx, {
        id,
        lastDay: addDays(day, 9),
        note: "Too long",
      }),
    ).toMatchObject({ ok: false })
    expect(
      await endLeaveFor(sara.ctx, { id, lastDay: "", note: "Changed my mind" }),
    ).toMatchObject({ ok: false })
    must(
      await endLeaveFor(hr.ctx, { id, lastDay: "", note: "Trip called off" }),
    )
    expect(await taken()).toBe(0)
  })

  it("verifies, rejects and deletes a staff document", async () => {
    const doc = await prisma.document.create({
      data: {
        tenantId: admin.tenantId,
        title: "CNIC",
        fileUrl: `${admin.tenantId}/staff-document/none.pdf`,
        staffId: sara.recordId,
      },
    })
    const status = async () => (await staffDocuments(admin))[0]?.status
    must(
      await decideStaffDocumentFor(hr.ctx, { id: doc.id, status: "VERIFIED" }),
    )
    expect(await status()).toBe("Verified")
    must(
      await decideStaffDocumentFor(hr.ctx, { id: doc.id, status: "REJECTED" }),
    )
    expect(await status()).toBe("Rejected")
    expect(
      await decideStaffDocumentFor(sara.ctx, {
        id: doc.id,
        status: "VERIFIED",
      }),
    ).toMatchObject({ ok: false })
    expect(await deleteStaffDocumentFor(hr.ctx, { id: doc.id })).toMatchObject({
      ok: false,
    })
    must(await deleteStaffDocumentFor(admin, { id: doc.id }))
    expect(await status()).toBeUndefined()
  })

  it("keeps a reopened payroll in step with later corrections", async () => {
    await prepare()
    must(await approvePayrollFor(admin, { month: NOV }))
    must(await reopenPayrollFor(admin, { month: NOV }))
    await mark("2026-11-02", "Absent")
    await prepare()
    expect((await slipOf(sara.userId))!.deductions).toContainEqual(
      expect.objectContaining({ label: "Absent 1 day", amount: 2000 }),
    )
  })
})
