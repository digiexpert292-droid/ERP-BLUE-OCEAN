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
  trainerReport,
} from "./payroll"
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
    delete process.env.RESEND_API_KEY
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

  it("lets HR prepare but not pay, and Accounts pay but not prepare", async () => {
    const hr = await addStaff(admin, "Hina Shah", { role: "hr" })
    const accounts = await addStaff(admin, "Ali Raza", { role: "accounts" })
    expect(
      await preparePayrollFor(accounts.ctx, { month: MONTH }),
    ).toMatchObject({
      ok: false,
    })
    must(await preparePayrollFor(hr.ctx, { month: MONTH }))
    must(await approvePayrollFor(hr.ctx, { month: MONTH }))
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
