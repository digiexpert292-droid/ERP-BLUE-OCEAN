import { beforeEach, describe, expect, it, vi } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../prisma/seed/seed"
import type { SignedIn } from "@/server/auth/viewer"
import { findSignedIn } from "@/server/auth/viewer"
import { prisma } from "@/server/db/prisma"
import { resetDb } from "@/test/db-reset"
import {
  changeInstitutePlanFor,
  getInstituteDetail,
  listInstitutes,
  listPlans,
  saveInstituteModulesFor,
  setInstituteStatusFor,
} from "./platform"

// The console reads the signed-in person from the request; here it is set by hand.
const signedIn = vi.hoisted(() => ({ current: null as SignedIn | null }))
vi.mock("@/server/auth/viewer", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/server/auth/viewer")>()),
  getSignedIn: async () => signedIn.current,
}))

const owner: SignedIn = {
  kind: "platform",
  authUserId: SEED_ACCOUNTS.platformOwner.id,
  name: "Owner",
  email: "owner@test.local",
  role: "platform_owner",
}
const support: SignedIn = { ...owner, role: "platform_support" }

describe("platform console", () => {
  let slug: string

  beforeEach(async () => {
    await resetDb()
    await seed(prisma, "Seed@12345")
    signedIn.current = owner
    slug = (await prisma.tenant.findFirstOrThrow()).slug
  })

  it("lists the institute with its plan and counts", async () => {
    const [row] = await listInstitutes()
    expect(row).toMatchObject({
      slug,
      status: "active",
      students: 0,
      campuses: 1,
    })
    expect(row!.staff).toBeGreaterThanOrEqual(1)
    expect((await listPlans()).map((p) => p.id)).toContain(row!.planId)
  })

  it("is closed to institute staff and read-only for support", async () => {
    signedIn.current = null
    await expect(listInstitutes()).rejects.toThrow()

    signedIn.current = support
    expect(await listInstitutes()).toHaveLength(1)
    expect(await setInstituteStatusFor({ slug, status: "suspended" })).toEqual({
      ok: false,
      error: "Only the platform owner can change institutes.",
    })
  })

  it("saves modules with what they need and keeps core on", async () => {
    const res = await saveInstituteModulesFor({ slug, modules: ["lms"] })
    expect(res).toEqual({ ok: true })
    const detail = await getInstituteDetail(slug)
    expect(detail!.enabledModules).toContain("core")
    expect(detail!.enabledModules).toContain("lms")
    expect(detail!.enabledModules).not.toContain("hr")
    expect(detail!.history[0]!.summary).toMatch(/Modules changed/)
  })

  it("suspends an institute so its people can't sign in, then reactivates it", async () => {
    const admin = SEED_ACCOUNTS.superAdmin.id
    expect(await findSignedIn(admin)).not.toBeNull()

    await setInstituteStatusFor({ slug, status: "suspended" })
    expect(await findSignedIn(admin)).toBeNull()

    await setInstituteStatusFor({ slug, status: "active" })
    expect(await findSignedIn(admin)).not.toBeNull()
  })

  it("changes the plan only to an active plan", async () => {
    expect(await changeInstitutePlanFor({ slug, planId: "growth" })).toEqual({
      ok: true,
    })
    expect((await getInstituteDetail(slug))!.planId).toBe("growth")
    expect((await changeInstitutePlanFor({ slug, planId: "nope" })).ok).toBe(
      false,
    )
  })
})
