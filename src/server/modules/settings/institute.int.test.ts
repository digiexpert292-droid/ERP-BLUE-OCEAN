import { beforeEach, describe, expect, it, vi } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { INSTITUTE_ID } from "@/server/auth/viewer"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { resetDb } from "@/test/db-reset"
import { saveInstituteFor } from "./institute"

vi.mock("next/cache", () => ({ updateTag: vi.fn() }))

const valid = {
  name: "Blue Ocean Campus",
  legalName: "Blue Ocean International Qualifications",
  address: "G.T. Road, Gujranwala",
  phone: "+92 300 0000000",
  email: "info@example.com",
  website: "https://example.com",
  portal: "https://campus.example.com",
  studentIdPrefix: "bo-",
  bankTitle: "Blue Ocean",
  bankName: "Meezan Bank",
  iban: "PK00MEZN0000",
  officeStart: "12:00",
  officeEnd: "20:00",
  graceMinutes: "10",
}

describe("saveInstitute", () => {
  let owner: Context

  beforeEach(async () => {
    await resetDb()
    await seed(prisma, "Seed@12345")
    owner = await buildContext({ authUserId: SEED_ACCOUNTS.superAdmin.id })
  })

  it("saves contact details, the ID prefix and the bank account", async () => {
    expect(await saveInstituteFor(owner, valid)).toEqual({
      ok: true,
      data: { slug: "blue-ocean" },
    })
    const t = await prisma.tenant.findUniqueOrThrow({
      where: { id: INSTITUTE_ID },
    })
    expect(t.settings).toMatchObject({
      phone: valid.phone,
      supportEmail: valid.email,
      studentIdPrefix: "BO-",
      bank: { title: "Blue Ocean", bank: "Meezan Bank", iban: "PK00MEZN0000" },
      officeHours: { start: "12:00", end: "20:00", graceMinutes: 10 },
    })
  })

  it("refuses a bad email", async () => {
    const res = await saveInstituteFor(owner, { ...valid, email: "nope" })
    expect(res.ok).toBe(false)
  })

  it("refuses office hours that close before they open", async () => {
    expect(
      await saveInstituteFor(owner, { ...valid, officeEnd: "11:00" }),
    ).toMatchObject({
      ok: false,
      fieldErrors: { officeEnd: ["The office must close after it opens."] },
    })
  })
})
