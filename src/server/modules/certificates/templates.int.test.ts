import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { peekId } from "@/server/ids/next-id"
import { resetDb } from "@/test/db-reset"
import { makeMember } from "@/test/factories"
import { listTemplates, saveTemplateFor } from "./templates"

describe("certificate templates", () => {
  let admin: Context
  beforeEach(async () => {
    await resetDb()
    await seed(prisma, "Seed@12345")
    admin = await buildContext({ authUserId: SEED_ACCOUNTS.superAdmin.id })
  })

  const tpl = {
    name: "HNC completion",
    heading: "Certificate of Completion",
    body: "{{student_name}} completed {{course}} with {{award}}.",
    accent: "navy",
    signatories: [{ name: "Ali Raza", role: "Principal" }],
    showQr: true,
    needResults: true,
    needAttendance: true,
    needFees: true,
    active: true,
  }

  it("saves a template and refuses unknown variables", async () => {
    expect(await saveTemplateFor(admin, tpl)).toMatchObject({ ok: true })
    expect(await listTemplates(admin)).toHaveLength(1)
    expect(
      await saveTemplateFor(admin, { ...tpl, body: "Hi {{nickname}}" }),
    ).toMatchObject({
      ok: false,
      fieldErrors: { body: [expect.stringContaining("nickname")] },
    })
  })

  it("needs one to three signatories", async () => {
    const s = { name: "Ali Raza", role: "Principal" }
    expect(
      await saveTemplateFor(admin, { ...tpl, signatories: [] }),
    ).toMatchObject({ ok: false })
    expect(
      await saveTemplateFor(admin, { ...tpl, signatories: [s, s, s, s] }),
    ).toMatchObject({ ok: false })
  })

  it("peeks the next number without taking it", async () => {
    const a = await peekId(admin.db, admin.tenantId, "certificate", {
      prefix: "BO-",
    })
    const b = await peekId(admin.db, admin.tenantId, "certificate", {
      prefix: "BO-",
    })
    expect(a).toBe(b)
    expect(a).toMatch(/^BO-CERT-\d{2}-0001$/)
  })

  it("does not let the front desk save", async () => {
    const desk = await buildContext({
      authUserId: await makeMember("front_desk"),
    })
    expect(await saveTemplateFor(desk, tpl)).toMatchObject({ ok: false })
  })
})
