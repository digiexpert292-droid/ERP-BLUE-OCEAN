import { beforeEach, describe, expect, it } from "vitest"
import { accountCodes } from "@/lib/accounting-rules"
import { campusInstant, campusToday } from "@/lib/time"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { setUpStandardChartFor } from "@/server/modules/accounting/accounts"
import { listEntries } from "@/server/modules/accounting/journal"
import { makeMember } from "@/test/factories"
import { lmsWorld, type LmsWorld } from "@/test/lms-fixture"
import {
  approvePayrollFor,
  markPayrollPaidFor,
  myPayslips,
  payrollRun,
  payrollRuns,
  preparePayrollFor,
  reopenPayrollFor,
  trainerReport,
} from "./payroll"
import { saveContractFor } from "./contracts"
import { applyLeaveFor, decideLeaveFor } from "./leave"
import {
  addStaff,
  addStaffWithoutLogin,
  addTrainer,
  must,
  type Person,
} from "./test-world"

const MONTH = "2026-11"

describe("payroll", () => {
  let world: LmsWorld
  let admin: Context
  let sara: Person
  let usman: Person

  beforeEach(async () => {
    delete process.env.BREVO_API_KEY
    delete process.env.INNGEST_EVENT_KEY
    world = await lmsWorld()
    admin = world.admin
    sara = await addStaff(admin, "Sara Malik", { salary: 90000 })
    usman = await addTrainer(admin, "Usman Tariq", { rate: 2500 })
    await prisma.classSession.create({
      data: {
        tenantId: admin.tenantId,
        batchId: world.batchId,
        trainerId: usman.recordId,
        startsAt: campusInstant("2026-11-10", "10:00"),
        endsAt: campusInstant("2026-11-10", "14:00"),
        topic: "Class",
        status: "COMPLETED",
      },
    })
    // Joined after the month: left off.
    await addStaff(admin, "New Joiner", { joined: "2026-12-01" })
  })

  it("replaces the payslips when a Draft is prepared again", async () => {
    expect(must(await preparePayrollFor(admin, { month: MONTH })).people).toBe(
      2,
    )
    const first = (await payrollRun(admin, MONTH))!.payslips.map(
      (p) => p.number,
    )
    must(await preparePayrollFor(admin, { month: MONTH }))
    const second = (await payrollRun(admin, MONTH))!.payslips.map(
      (p) => p.number,
    )
    expect(second).toHaveLength(2)
    expect(second.some((n) => first.includes(n))).toBe(false)
    expect(first[0]).toMatch(/^PS-2026-\d{4}$/)
  })

  it("refuses to prepare an Approved run, or a future month", async () => {
    must(await preparePayrollFor(admin, { month: MONTH }))
    must(await approvePayrollFor(admin, { month: MONTH }))
    expect(await preparePayrollFor(admin, { month: MONTH })).toMatchObject({
      ok: false,
    })
    expect(await preparePayrollFor(admin, { month: "2099-01" })).toMatchObject({
      ok: false,
    })
  })

  it("totals a run as the sum of its payslips", async () => {
    must(await preparePayrollFor(admin, { month: MONTH }))
    const run = (await payrollRun(admin, MONTH))!
    const [summary] = await payrollRuns(admin)
    const sum = (k: "gross" | "tax" | "net") =>
      run.payslips.reduce((n, p) => n + p[k], 0)
    expect(summary).toMatchObject({
      people: 2,
      gross: sum("gross"),
      tax: sum("tax"),
      net: sum("net"),
    })
    const visiting = run.payslips.find((p) => p.employeeId === usman.userId)!
    expect(visiting).toMatchObject({ gross: 10000, tax: 1000, net: 9000 })
  })

  it("shows pay in the trainer report only to people who may see payroll", async () => {
    must(await preparePayrollFor(admin, { month: MONTH }))
    must(await approvePayrollFor(admin, { month: MONTH }))
    const seenBy = async (ctx: Context) => {
      const { rows, showPay } = await trainerReport(ctx, [MONTH], MONTH)
      const row = rows.find((r) => r.userId === usman.userId)!
      expect(row.hours).toEqual([4])
      return { showPay, pay: row.pay }
    }
    expect(await seenBy(admin)).toEqual({ showPay: true, pay: 9000 })
    for (const role of ["accounts", "hr"] as const)
      expect(
        await seenBy(
          await buildContext({ authUserId: await makeMember(role) }),
        ),
      ).toEqual({ showPay: true, pay: 9000 })
    for (const role of ["front_desk", "coordinator"] as const)
      expect(
        await seenBy(
          await buildContext({ authUserId: await makeMember(role) }),
        ),
      ).toEqual({ showPay: false, pay: null })
  })

  it("posts one balanced entry when paid, and refuses a second click", async () => {
    await setUpStandardChartFor(admin)
    must(await preparePayrollFor(admin, { month: MONTH }))
    must(await approvePayrollFor(admin, { month: MONTH }))
    const paidOn = campusToday()
    expect(
      await markPayrollPaidFor(admin, { month: MONTH, paidOn }),
    ).toMatchObject({ ok: true, data: { posted: true } })
    expect(
      await markPayrollPaidFor(admin, { month: MONTH, paidOn }),
    ).toMatchObject({ ok: false, error: "This payroll is already paid." })

    const run = (await payrollRun(admin, MONTH))!
    const net = run.payslips.reduce((n, p) => n + p.net, 0)
    const tax = run.payslips.reduce((n, p) => n + p.tax, 0)
    const entries = (await listEntries(admin)).filter(
      (e) => e.source === "Payroll",
    )
    expect(entries).toHaveLength(1)
    const lines = entries[0]!.lines
    const debit = lines.reduce((n, l) => n + l.debit, 0)
    const credit = lines.reduce((n, l) => n + l.credit, 0)
    expect(debit).toBe(net + tax)
    expect(credit).toBe(debit)
    expect(
      lines.find((l) => l.account === accountCodes.taxPayable)?.credit,
    ).toBe(tax)
    expect(
      await admin.db.outboxMessage.count({ where: { status: "LOGGED" } }),
    ).toBe(2)
  })

  it("pays staff without a login, with no notice to a portal they lack", async () => {
    await setUpStandardChartFor(admin)
    await addStaffWithoutLogin(admin, "Gul Khan")
    const gul = await prisma.user.findFirstOrThrow({
      where: { email: "gul.khan@example.com" },
      select: { id: true },
    })
    expect(must(await preparePayrollFor(admin, { month: MONTH })).people).toBe(
      3,
    )
    expect(
      (await payrollRun(admin, MONTH))!.payslips.find(
        (p) => p.employeeId === gul.id,
      ),
    ).toMatchObject({ gross: 40000 })
    must(await approvePayrollFor(admin, { month: MONTH }))
    must(
      await markPayrollPaidFor(admin, { month: MONTH, paidOn: campusToday() }),
    )
    expect(
      await admin.db.notification.count({ where: { userId: gul.id } }),
    ).toBe(0)
    expect(
      await admin.db.notification.count({ where: { type: "Payroll" } }),
    ).toBe(2)
  })

  it("shows a staff member only their own payslips once approved", async () => {
    must(await preparePayrollFor(admin, { month: MONTH }))
    expect(await myPayslips(sara.ctx)).toEqual([])
    must(await approvePayrollFor(admin, { month: MONTH }))
    const mine = await myPayslips(sara.ctx)
    expect(mine.map((p) => p.employeeId)).toEqual([sara.userId])
    await expect(payrollRun(sara.ctx, MONTH)).rejects.toThrow()
  })

  const slipOf = async (month: string, userId: string) =>
    (await payrollRun(admin, month))!.payslips.find(
      (p) => p.employeeId === userId,
    )

  it("keeps the old pay until a new contract starts", async () => {
    const contract = (startDate: string, salary: number) =>
      saveContractFor(admin, {
        userId: sara.userId,
        kind: "Permanent",
        designation: "Officer",
        startDate,
        payBasis: "Monthly",
        salary,
        leavePolicy: { annual: 18, casual: 10, sick: 8 },
        bankAccount: "PK-1",
      })
    // Only a future contract: the staff record's own salary still counts.
    must(await contract("2099-07-01", 200000))
    must(await preparePayrollFor(admin, { month: MONTH }))
    expect((await slipOf(MONTH, sara.userId))?.gross).toBe(90000)
    // A raise from 1 December counts in December, not in November.
    must(await contract("2026-01-05", 95000))
    must(await contract("2026-12-01", 120000))
    must(await preparePayrollFor(admin, { month: MONTH }))
    must(await preparePayrollFor(admin, { month: "2026-12" }))
    expect(await slipOf(MONTH, sara.userId)).toMatchObject({
      gross: 95000,
      bank: "PK-1",
    })
    expect((await slipOf("2026-12", sara.userId))?.gross).toBe(120000)
  })

  it("splits unpaid leave between the months it covers", async () => {
    const { id } = must(
      await applyLeaveFor(sara.ctx, {
        type: "Unpaid",
        from: "2026-10-26",
        to: "2026-11-07",
        reason: "Travel",
      }),
    )
    must(await decideLeaveFor(admin, { id, status: "APPROVED" }))
    const leaveIn = async (month: string) => {
      must(await preparePayrollFor(admin, { month }))
      return (await slipOf(month, sara.userId))!.deductions[1]
    }
    // 26–31 Oct is 6 working days, 2–7 Nov is 6 (the 1st is a Sunday).
    const part = { label: "Unpaid leave 6 days", amount: 20769 }
    expect(await leaveIn("2026-10")).toEqual(part)
    expect(await leaveIn(MONTH)).toEqual(part)
  })

  it("pays a new joiner from the joining date", async () => {
    const late = await addStaff(admin, "Late Joiner", {
      salary: 50000,
      joined: "2026-11-16",
    })
    must(await preparePayrollFor(admin, { month: MONTH }))
    // 16–30 Nov is 13 of the month's 25 working days.
    expect(await slipOf(MONTH, late.userId)).toMatchObject({
      gross: 26000,
      from: "2026-11-16",
      earnings: [{ label: "Basic salary (from 16 Nov)", amount: 26000 }],
    })
  })

  it("sends an approved run back to draft, but never a paid one", async () => {
    expect(await reopenPayrollFor(admin, { month: MONTH })).toMatchObject({
      ok: false,
    })
    must(await preparePayrollFor(admin, { month: MONTH }))
    must(await approvePayrollFor(admin, { month: MONTH }))
    const accounts = await addStaff(admin, "Ali Raza", { role: "accounts" })
    expect(
      await reopenPayrollFor(accounts.ctx, { month: MONTH }),
    ).toMatchObject({ ok: false })
    must(await reopenPayrollFor(admin, { month: MONTH }))
    expect(await payrollRun(admin, MONTH)).toMatchObject({
      status: "Draft",
      approvedBy: undefined,
    })
    expect(await myPayslips(sara.ctx)).toEqual([])
    must(await preparePayrollFor(admin, { month: MONTH }))
    must(await approvePayrollFor(admin, { month: MONTH }))
    must(
      await markPayrollPaidFor(admin, { month: MONTH, paidOn: campusToday() }),
    )
    expect(await reopenPayrollFor(admin, { month: MONTH })).toMatchObject({
      ok: false,
    })
  })

  it("keeps the name of someone who has left on their old payslips", async () => {
    must(await preparePayrollFor(admin, { month: MONTH }))
    await prisma.staffMember.update({
      where: { id: sara.recordId },
      data: { status: "INACTIVE" },
    })
    expect(
      (await payrollRun(admin, MONTH))!.employees.map((e) => e.name),
    ).toContain("Sara Malik")
    // They are not paid again.
    must(await preparePayrollFor(admin, { month: MONTH }))
    expect(await slipOf(MONTH, sara.userId)).toBeUndefined()
  })

  it("links the payslip notice to each person's own page", async () => {
    must(await preparePayrollFor(admin, { month: MONTH }))
    must(await approvePayrollFor(admin, { month: MONTH }))
    must(
      await markPayrollPaidFor(admin, { month: MONTH, paidOn: campusToday() }),
    )
    const linkOf = async (userId: string) =>
      (await admin.db.notification.findFirst({ where: { userId } }))?.link
    expect(await linkOf(sara.userId)).toBe("/admin/my-leave")
    expect(await linkOf(usman.userId)).toBe("/trainer/leave-pay")
  })

  it("lets HR prepare but not pay, and Accounts pay but not prepare", async () => {
    const hr = await addStaff(admin, "Hina Shah", { role: "hr" })
    const accounts = await addStaff(admin, "Ali Raza", { role: "accounts" })
    expect(
      await preparePayrollFor(accounts.ctx, { month: MONTH }),
    ).toMatchObject({
      ok: false,
    })
    must(await preparePayrollFor(hr.ctx, { month: MONTH }))
    // HR is on this payroll too, so an admin approves it.
    expect(await approvePayrollFor(hr.ctx, { month: MONTH })).toMatchObject({
      ok: false,
    })
    must(await approvePayrollFor(admin, { month: MONTH }))
    const paidOn = campusToday()
    expect(
      await markPayrollPaidFor(hr.ctx, { month: MONTH, paidOn }),
    ).toMatchObject({ ok: false })
    expect(
      await markPayrollPaidFor(accounts.ctx, { month: MONTH, paidOn }),
    ).toMatchObject({ ok: true })
    expect((await payrollRuns(accounts.ctx))[0]?.status).toBe("Paid")
  })
})
