import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { campusToday } from "@/lib/time"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import {
  createBatchFor,
  createIntakeFor,
} from "@/server/modules/academics/batches"
import {
  createCourseFor,
  createProgrammeFor,
} from "@/server/modules/academics/courses"
import { enrolStudentFor } from "@/server/modules/enrolments/enrolments"
import { createStudentFor } from "@/server/modules/students/students"
import { resetDb } from "@/test/db-reset"
import { makeMember } from "@/test/factories"
import {
  decideFor,
  listDiscounts,
  listRefunds,
  markRefundPaidFor,
  requestDiscountFor,
  requestRefundFor,
  requestWaiverFor,
} from "./adjustments"
import { getInvoice, listInvoices } from "./invoices"
import { recordPaymentFor } from "./payments"
import { createFeePlanFor } from "./plans"

const today = campusToday()

describe("discounts, waivers and refunds", () => {
  let admin: Context
  let accounts: Context
  let invoiceId: string

  beforeEach(async () => {
    await resetDb()
    await seed(prisma, "Seed@12345")
    admin = await buildContext({ authUserId: SEED_ACCOUNTS.superAdmin.id })
    accounts = await buildContext({ authUserId: await makeMember("accounts") })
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
      capacity: 5,
      start: "2090-09-21",
      end: "2091-09-20",
    })
    if (!b.ok) throw new Error(b.error)
    // 55,000 over two instalments: 33,000 and 22,000.
    const plan = await createFeePlanFor(admin, {
      courseId: c.data.id,
      name: "HNC Computing · PKR",
      currency: "PKR",
      admission: 5000,
      tuition: 50000,
      exam: 0,
      scheduleId: "2",
      lateFee: 2000,
      graceDays: 7,
      active: true,
    })
    if (!plan.ok) throw new Error(plan.error)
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
      courseId: "",
      batchId: "",
      notes: "",
    })
    if (!s.ok) throw new Error(s.error)
    const e = await enrolStudentFor(admin, {
      studentId: s.data.id,
      courseId: c.data.id,
      batchId: b.data.id,
      feePlanId: plan.data.id,
      scheduleId: "2",
    })
    if (!e.ok) throw new Error(e.error)
    invoiceId = (await prisma.invoice.findFirstOrThrow()).id
  })

  const pay = async (amount: number) => {
    const r = await recordPaymentFor(admin, {
      invoiceId,
      amount,
      method: "Cash",
      reference: "",
      paidOn: today,
    })
    if (!r.ok) throw new Error(r.error)
  }

  it("does not let the requester approve their own discount", async () => {
    const d = await requestDiscountFor(admin, {
      invoiceId,
      kind: "Merit scholarship",
      percent: 20,
      reason: "Top of the class",
    })
    if (!d.ok) throw new Error(d.error)
    expect(
      await decideFor(admin, {
        kind: "discount",
        id: d.data.id,
        approve: true,
      }),
    ).toMatchObject({
      ok: false,
      error: "Someone else must approve a discount you asked for.",
    })
    expect((await listDiscounts(admin))[0]).toMatchObject({
      status: "Pending",
      mine: true,
    })
  })

  it("takes an approved 20% discount off the unpaid instalments only", async () => {
    await pay(33000)
    const d = await requestDiscountFor(accounts, {
      invoiceId,
      kind: "Sibling",
      percent: 20,
      reason: "Brother in HND",
    })
    if (!d.ok) throw new Error(d.error)
    expect(d.data.amount).toBe(11000)
    expect(
      await decideFor(admin, {
        kind: "discount",
        id: d.data.id,
        approve: true,
      }),
    ).toMatchObject({
      ok: true,
    })
    const inv = await getInvoice(admin, invoiceId)
    expect(inv).toMatchObject({
      discount: 11000,
      total: 44000,
      paid: 33000,
      balance: 11000,
    })
    expect(inv?.instalments.map((i) => [i.amount, i.paid])).toEqual([
      [33000, 33000],
      [11000, 0],
    ])
  })

  it("writes off an approved waiver and needs a reason to reject", async () => {
    const w = await requestWaiverFor(accounts, {
      invoiceId,
      amount: 2000,
      reason: "Hardship case",
    })
    if (!w.ok) throw new Error(w.error)
    expect(
      await decideFor(admin, { kind: "waiver", id: w.data.id, approve: false }),
    ).toMatchObject({
      ok: false,
      fieldErrors: { note: ["Say why it is rejected."] },
    })
    expect(
      await decideFor(admin, { kind: "waiver", id: w.data.id, approve: true }),
    ).toMatchObject({
      ok: true,
    })
    expect(await getInvoice(admin, invoiceId)).toMatchObject({
      total: 53000,
      balance: 53000,
    })
    expect(
      await requestWaiverFor(accounts, {
        invoiceId,
        amount: 60000,
        reason: "Too much asked",
      }),
    ).toMatchObject({
      ok: false,
      fieldErrors: {
        amount: ["A waiver can't be more than what is outstanding."],
      },
    })
  })

  it("refuses a refund above what was paid, and a paid refund lowers paid", async () => {
    await pay(55000)
    expect(
      await requestRefundFor(accounts, {
        invoiceId,
        amount: 55001,
        method: "Bank transfer",
        reason: "Paid twice by mistake",
      }),
    ).toMatchObject({
      ok: false,
      fieldErrors: { amount: ["A refund can't be more than what was paid."] },
    })

    const r = await requestRefundFor(accounts, {
      invoiceId,
      amount: 5000,
      method: "Bank transfer",
      reason: "Exam fee not needed",
    })
    if (!r.ok) throw new Error(r.error)
    expect(r.data.number).toBe(`RFD-${today.slice(2, 4)}-0001`)
    // Not paid out before it is approved.
    expect(
      await markRefundPaidFor(admin, {
        refundId: r.data.id,
        method: "Bank transfer",
        paidOn: today,
      }),
    ).toMatchObject({
      ok: false,
      error: "Only an approved refund can be paid out.",
    })
    expect(
      await decideFor(admin, { kind: "refund", id: r.data.id, approve: true }),
    ).toMatchObject({
      ok: true,
    })
    expect(
      await markRefundPaidFor(admin, {
        refundId: r.data.id,
        method: "Bank transfer",
        paidOn: today,
      }),
    ).toMatchObject({ ok: true })

    const inv = await getInvoice(admin, invoiceId)
    expect(inv).toMatchObject({
      paid: 50000,
      refunded: 5000,
      balance: 5000,
      status: "Partial",
    })
    expect((await listRefunds(admin))[0]).toMatchObject({
      status: "Paid",
      paidOn: today,
    })
  })

  it("lets accounts ask but not a trainer or a student", async () => {
    expect(
      (
        await requestDiscountFor(accounts, {
          invoiceId,
          kind: "Other",
          percent: 5,
          reason: "Goodwill",
        })
      ).ok,
    ).toBe(true)
    const trainer = await buildContext({
      authUserId: await makeMember("trainer"),
    })
    expect(
      await requestDiscountFor(trainer, {
        invoiceId,
        kind: "Other",
        percent: 5,
        reason: "Goodwill",
      }),
    ).toEqual({ ok: false, error: "You don't have permission to do this." })
    await expect(listDiscounts(trainer)).rejects.toThrow()
    // Students hold "own" fee access: never the institute-wide lists.
    const student = await buildContext({
      authUserId: await makeMember("student"),
    })
    await expect(listInvoices(student)).rejects.toThrow()
    await expect(listDiscounts(student)).rejects.toThrow()
  })

  it("refuses a discount above the unpaid fee when it is asked for", async () => {
    const ask = (percent: number) =>
      requestDiscountFor(accounts, {
        invoiceId,
        kind: "Sibling",
        percent,
        reason: "Brother is enrolled",
      })
    await pay(50000)
    expect(await ask(10)).toMatchObject({
      ok: false,
      fieldErrors: { percent: ["This discount is more than the unpaid fee."] },
    })
    expect((await ask(9)).ok).toBe(true)
    await pay(5000)
    expect(await ask(1)).toMatchObject({
      ok: false,
      fieldErrors: {
        percent: ["This invoice has no unpaid fee left to discount."],
      },
    })
  })
})
