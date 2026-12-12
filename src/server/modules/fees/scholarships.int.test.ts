import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { addDays, campusToday } from "@/lib/time"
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
import { getInvoice, listInvoices } from "./invoices"
import { createFeePlanFor } from "./plans"
import {
  listFamilies,
  listScholarships,
  previewPolicyDiscounts,
  saveScholarshipFor,
  saveSiblingPolicyFor,
} from "./scholarships"

const today = campusToday()

describe("scholarships and the sibling policy", () => {
  let admin: Context
  let courseId: string
  let batchId: string
  let planId: string
  let n = 0

  beforeEach(async () => {
    n = 0
    await resetDb()
    await seed(prisma, "Seed@12345")
    admin = await buildContext({ authUserId: SEED_ACCOUNTS.superAdmin.id })
    const p = await createProgrammeFor(admin, {
      level: 4,
      name: "HNC",
      short: "HNC",
      equivalent: "",
      duration: "",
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
    const i = await createIntakeFor(admin, {
      name: "Fall 2090",
      start: "2090-09-21",
      end: "2091-09-20",
      isOpen: true,
    })
    if (!i.ok) throw new Error(i.error)
    const b = await createBatchFor(admin, {
      code: "C1",
      courseId,
      intakeId: i.data.id,
      roomId: "",
      mode: "Full-time",
      capacity: 10,
      start: "2090-09-21",
      end: "2091-09-20",
    })
    if (!b.ok) throw new Error(b.error)
    batchId = b.data.id
    // 55,000 in one payment.
    const plan = await createFeePlanFor(admin, {
      courseId,
      name: "HNC Computing · PKR",
      currency: "PKR",
      admission: 5000,
      tuition: 50000,
      exam: 0,
      scheduleId: "1",
      lateFee: 2000,
      graceDays: 7,
      active: true,
    })
    if (!plan.ok) throw new Error(plan.error)
    planId = plan.data.id
  })

  async function student() {
    n += 1
    const s = await createStudentFor(admin, {
      name: `Student ${n}`,
      fatherName: "Imran Khan",
      gender: "Female",
      dob: "2005-04-12",
      cnic: `34101-123456${n}-2`,
      phone: "+92 300 1234567",
      email: `s${n}@example.com`,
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
    return s.data.id
  }

  /** Two students sharing one guardian. */
  async function siblings() {
    const [first, second] = [await student(), await student()]
    const g = await prisma.guardian.create({
      data: {
        tenantId: admin.tenantId,
        name: "Imran Khan",
        phone: "+92 300 7654321",
      },
    })
    for (const studentId of [first, second])
      await prisma.studentGuardian.create({
        data: {
          tenantId: admin.tenantId,
          studentId,
          guardianId: g.id,
          relation: "Father",
        },
      })
    return [first, second] as const
  }

  async function enrol(studentId: string) {
    const e = await enrolStudentFor(admin, {
      studentId,
      courseId,
      batchId,
      feePlanId: planId,
      scheduleId: "1",
    })
    if (!e.ok) throw new Error(e.error)
    return (await prisma.invoice.findFirstOrThrow({ where: { studentId } })).id
  }

  it("gives the second sibling the policy percent on enrolment", async () => {
    expect(
      await saveSiblingPolicyFor(admin, { second: 10, thirdPlus: 20 }),
    ).toMatchObject({
      ok: true,
    })
    const [first, second] = await siblings()
    const firstInvoice = await enrol(first)
    const secondInvoice = await enrol(second)

    expect(await getInvoice(admin, firstInvoice)).toMatchObject({
      discount: 0,
      total: 55000,
    })
    const inv = await getInvoice(admin, secondInvoice)
    expect(inv).toMatchObject({ discount: 5500, total: 49500, balance: 49500 })
    expect(inv?.discounts).toEqual([
      expect.objectContaining({
        kind: "Sibling",
        status: "Approved",
        amount: 5500,
        reason: "Sibling policy · child 2",
      }),
    ])
    expect((await listFamilies(admin))[0]?.children.map((c) => c.id)).toEqual([
      first,
      second,
    ])
  })

  it("offers a scholarship until it expires", async () => {
    const holder = await student()
    const expired = await saveScholarshipFor(admin, {
      name: "Old merit award",
      kind: "Merit",
      percent: 50,
      studentId: holder,
      validUntil: addDays(today, -1),
    })
    expect(expired.ok).toBe(true)
    expect(await previewPolicyDiscounts(admin, holder)).toEqual([])

    await saveScholarshipFor(admin, {
      name: "Sports award",
      kind: "Sports",
      amount: 10000,
      studentId: holder,
      validUntil: addDays(today, 30),
    })
    expect(await previewPolicyDiscounts(admin, holder)).toEqual([
      {
        kind: "Other",
        reason: "Scholarship · Sports award",
        percent: null,
        amount: 10000,
      },
    ])
    const invoiceId = await enrol(holder)
    expect(await getInvoice(admin, invoiceId)).toMatchObject({
      discount: 10000,
      total: 45000,
    })
    expect(
      (await listScholarships(admin)).map((s) => [s.name, s.expired]),
    ).toEqual([
      ["Old merit award", true],
      ["Sports award", false],
    ])
  })

  it("does not change existing invoices when the policy changes", async () => {
    await saveSiblingPolicyFor(admin, { second: 10, thirdPlus: 20 })
    const [first, second] = await siblings()
    await enrol(first)
    const secondInvoice = await enrol(second)
    await saveSiblingPolicyFor(admin, { second: 50, thirdPlus: 50 })
    expect(await getInvoice(admin, secondInvoice)).toMatchObject({
      discount: 5500,
      total: 49500,
    })
    expect((await listInvoices(admin)).map((i) => i.total).sort()).toEqual([
      49500, 55000,
    ])
  })

  it("refuses a scholarship with both a percent and an amount, and the front desk", async () => {
    expect(
      await saveScholarshipFor(admin, {
        name: "Mixed",
        kind: "Other",
        percent: 10,
        amount: 500,
      }),
    ).toMatchObject({
      ok: false,
      fieldErrors: { percent: ["Give a percent or a fixed amount, not both."] },
    })
    const desk = await buildContext({
      authUserId: await makeMember("front_desk"),
    })
    expect(
      await saveSiblingPolicyFor(desk, { second: 10, thirdPlus: 10 }),
    ).toEqual({
      ok: false,
      error: "You don't have permission to do this.",
    })
  })
})
