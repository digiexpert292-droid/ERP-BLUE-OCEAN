import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { createIntakeFor } from "@/server/modules/academics/batches"
import { resetDb } from "@/test/db-reset"
import { makeMember } from "@/test/factories"
import { markSetupStepFor, setupDone } from "./setup"

describe("setup checklist", () => {
  let admin: Context

  beforeEach(async () => {
    await resetDb()
    await seed(prisma, "Seed@12345")
    admin = await buildContext({ authUserId: SEED_ACCOUNTS.superAdmin.id })
  })

  it("counts steps from what the institute has, plus steps marked done", async () => {
    const before = await setupDone(admin)
    expect(before).not.toContain("sessions")
    expect(before).not.toContain("structure")

    await createIntakeFor(admin, {
      name: "Fall 2090",
      start: "2090-09-21",
      end: "2091-09-20",
      isOpen: true,
    })
    expect(await markSetupStepFor(admin, { step: "structure" })).toMatchObject({
      ok: true,
    })
    expect(await markSetupStepFor(admin, { step: "structure" })).toMatchObject({
      ok: true,
    })

    const after = await setupDone(admin)
    expect(after).toEqual(expect.arrayContaining(["sessions", "structure"]))
    expect(after).not.toContain("students")
  })

  it("lets only settings admins mark steps", async () => {
    const trainer = await buildContext({
      authUserId: await makeMember("trainer"),
    })
    expect(await markSetupStepFor(trainer, { step: "fees" })).toMatchObject({
      ok: false,
    })
  })
})
