import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../prisma/seed/seed"
import { enabledModules, plans } from "@/lib/modules"
import { searchIndex } from "@/lib/search-rules"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { createStudentFor } from "@/server/modules/students/students"
import { resetDb } from "@/test/db-reset"
import { makeMember } from "@/test/factories"
import { buildIndex } from "./index"

const enterprise = enabledModules(
  plans.find((p) => p.id === "enterprise")!.modules,
)
const growth = enabledModules(plans.find((p) => p.id === "growth")!.modules)

describe("buildIndex", () => {
  let admin: Context

  beforeEach(async () => {
    await resetDb()
    await seed(prisma, "Seed@12345")
    admin = await buildContext({ authUserId: SEED_ACCOUNTS.superAdmin.id })
    const res = await createStudentFor(admin, {
      name: "Ayesha Khan",
      fatherName: "Imran Khan",
      gender: "Female",
      dob: "2005-04-12",
      cnic: "34101-1234567-2",
      phone: "+92 300 1234567",
      email: "ayesha@example.com",
      address: "House 12, Model Town",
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
    if (!res.ok) throw new Error(res.error)
  })

  it("lists each admin menu page once", async () => {
    const pages = (
      await buildIndex({ ...admin, modules: enterprise }, "x", "academy")
    ).filter((i) => i.kind === "Pages")
    expect(pages.length).toBeGreaterThan(50)
    expect(new Set(pages.map((p) => p.href)).size).toBe(pages.length)
  })

  it("finds a student from the database by ID or name", async () => {
    for (const q of ["BO-0001", "ayesha"]) {
      const groups = searchIndex(
        await buildIndex({ ...admin, modules: enterprise }, q, "academy"),
        q,
        enterprise,
      )
      expect(groups.find((g) => g.kind === "Students")?.items[0]).toMatchObject(
        {
          id: "BO-0001",
          title: "Ayesha Khan",
        },
      )
    }
  })

  it("never returns accounting or HR applicants to a Growth plan", async () => {
    const ctx = { ...admin, modules: growth }
    for (const q of ["vouchers", "adeel"]) {
      const hrefs = searchIndex(
        await buildIndex(ctx, q, "school"),
        q,
        growth,
      ).flatMap((g) => g.items.map((i) => i.href))
      expect(hrefs.some((h) => h.startsWith("/admin/accounting"))).toBe(false)
      expect(hrefs.some((h) => h.startsWith("/admin/hr"))).toBe(false)
    }
  })

  it("gives a trainer no students outside their batches", async () => {
    const trainer = await buildContext({
      authUserId: await makeMember("trainer"),
    })
    const index = await buildIndex(trainer, "ayesha", "academy")
    expect(index.some((i) => i.kind === "Students")).toBe(false)
  })
})
