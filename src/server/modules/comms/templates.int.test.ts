import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { resetDb } from "@/test/db-reset"
import { makeMember } from "@/test/factories"
import { listTemplates, saveTemplateFor } from "./templates"

describe("message templates", () => {
  let admin: Context

  beforeEach(async () => {
    await resetDb()
    await seed(prisma, "Seed@12345")
    admin = await buildContext({ authUserId: SEED_ACCOUNTS.superAdmin.id })
  })

  it("saves a template and lists the variables it uses", async () => {
    const r = await saveTemplateFor(admin, {
      name: "Fee reminder",
      channel: "Email",
      subject: "Fee due {{due_date}}",
      body: "Dear {{student_name}}, {{amount}} is due.",
    })
    expect(r.ok).toBe(true)
    const [t] = await listTemplates(admin)
    expect(t?.variables.sort()).toEqual(["amount", "due_date", "student_name"])
  })

  it("refuses an unknown variable and names it", async () => {
    const r = await saveTemplateFor(admin, {
      name: "Bad",
      channel: "SMS",
      body: "Hi {{nickname}}",
    })
    expect(r).toMatchObject({ ok: false, error: "Unknown variable: nickname" })
  })

  it("needs a subject for email and keeps SMS short", async () => {
    const email = await saveTemplateFor(admin, {
      name: "No subject",
      channel: "Email",
      body: "Hello",
    })
    expect(email.ok).toBe(false)
    const sms = await saveTemplateFor(admin, {
      name: "Long",
      channel: "SMS",
      body: "x".repeat(321),
    })
    expect(sms.ok).toBe(false)
  })

  it("needs settings access", async () => {
    const trainer = await buildContext({
      authUserId: await makeMember("trainer"),
    })
    const r = await saveTemplateFor(trainer, {
      name: "Hi",
      channel: "WhatsApp",
      body: "Hi",
    })
    expect(r.ok).toBe(false)
  })
})
