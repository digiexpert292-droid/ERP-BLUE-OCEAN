import { describe, expect, it } from "vitest"
import { guardRedirect } from "@/lib/guard"
import { isPlatformRole } from "@/lib/rbac"

describe("guardRedirect", () => {
  it("sends signed-out visitors to sign-in", () => {
    expect(guardRedirect("admin", null)).toEqual({ redirect: "/login" })
  })

  it("keeps institute staff out of the platform console", () => {
    expect(guardRedirect("platform", "super_admin")).toEqual({
      redirect: "/forbidden",
    })
  })

  it("sends platform staff from an institute portal to the console", () => {
    expect(guardRedirect("admin", "platform_owner")).toEqual({
      redirect: "/platform",
    })
  })

  it("lets platform staff into the console", () => {
    expect(guardRedirect("platform", "platform_support")).toBeNull()
  })

  it("keeps each institute role in its own portal", () => {
    expect(guardRedirect("trainer", "student")).toEqual({
      redirect: "/forbidden",
    })
    expect(guardRedirect("admin", "super_admin")).toBeNull()
  })
})

describe("isPlatformRole", () => {
  it("recognises platform roles only", () => {
    expect(isPlatformRole("platform_billing")).toBe(true)
    expect(isPlatformRole("admin")).toBe(false)
  })
})
