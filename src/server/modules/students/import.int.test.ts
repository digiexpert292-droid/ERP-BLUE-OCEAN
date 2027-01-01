import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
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
import { resetDb } from "@/test/db-reset"
import { makeMember } from "@/test/factories"
import { importStudentsFor, previewStudentImport } from "./import"
import { listStudents } from "./students"

const values = (n: number, extra: Record<string, string> = {}) => ({
  name: `Student ${n}`,
  father_name: "Imran Khan",
  gender: "Female",
  date_of_birth: "2005-04-12",
  cnic: `34101-123456${n}-2`,
  phone: "+92 300 1234567",
  email: `s${n}@example.com`,
  address: "House 12, Model Town",
  city: "Gujranwala",
  country: "",
  batch_code: "",
  ...extra,
})
const rows = (...list: Record<string, string>[]) => ({
  rows: list.map((v, i) => ({ line: i + 2, values: v })),
})

describe("students CSV import", () => {
  let admin: Context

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
      capacity: 2,
      start: "2090-09-21",
      end: "2091-09-20",
    })
    if (!b.ok) throw new Error(b.error)
  })

  it("imports all rows in one go with IDs, enrolments and one audit row", async () => {
    const res = await importStudentsFor(
      admin,
      rows(
        values(1, { batch_code: "c1" }),
        values(2),
        values(3, { batch_code: "C1" }),
      ),
    )
    expect(res).toMatchObject({
      ok: true,
      data: { count: 3, first: "BO-0001", last: "BO-0003" },
    })
    const list = await listStudents(admin)
    expect(list).toHaveLength(3)
    expect(list.filter((s) => s.batch === "C1")).toHaveLength(2)
    expect(
      await prisma.auditLog.findMany({ where: { module: "students" } }),
    ).toEqual([
      expect.objectContaining({
        summary: "3 students imported (BO-0001 – BO-0003)",
      }),
    ])
  })

  it("previews every problem: repeats, registered, unknown batch, full batch", async () => {
    await importStudentsFor(admin, rows(values(1)))
    await makeMember("hr")
    const preview = await previewStudentImport(
      admin,
      rows(
        values(1),
        values(2),
        values(2),
        values(3, { batch_code: "ZZ9" }),
        values(4, { batch_code: "C1" }),
        values(5, { batch_code: "C1" }),
        values(6, { batch_code: "C1" }),
        values(7, { phone: "0300" }),
        values(8, { email: "hr@test.local" }),
      ),
    )
    expect(preview.map((r) => r.errors)).toEqual([
      ["Email already registered", "CNIC already registered"],
      [],
      ["Email repeated in the file", "CNIC repeated in the file"],
      ["Unknown or finished batch code"],
      [],
      [],
      ["Batch is full"],
      ["Enter a Pakistani number: +92 and 10 digits, e.g. +92 300 1234567"],
      ["Email already belongs to a login here"],
    ])
  })

  it("saves nothing when any row has an error", async () => {
    const res = await importStudentsFor(
      admin,
      rows(values(1), values(2, { email: "bad" })),
    )
    expect(res).toMatchObject({
      ok: false,
      error: "1 row has errors (line 3). Nothing was imported.",
    })
    expect(await prisma.student.count()).toBe(0)
    expect(await prisma.idFormat.count()).toBe(0)
  })

  it("refuses a trainer", async () => {
    const trainer = await buildContext({
      authUserId: await makeMember("trainer"),
    })
    expect(await importStudentsFor(trainer, rows(values(1)))).toMatchObject({
      ok: false,
      error: "You don't have permission to do this.",
    })
  })
})
