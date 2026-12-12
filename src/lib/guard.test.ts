import { describe, expect, it } from "vitest"
import { guardRedirect, portalAllows } from "@/lib/guard"
import { isPlatformRole } from "@/lib/rbac"
import { homeForRole } from "@/lib/session"

describe("guardRedirect", () => {
  it("sends signed-out visitors to sign-in", () => {
    expect(guardRedirect(false)).toEqual({ redirect: "/login" })
  })

  it("lets visitors with a session through to the server check", () => {
    expect(guardRedirect(true)).toBeNull()
  })
})

describe("portalAllows", () => {
  it("keeps institute staff out of the platform console", () => {
    expect(portalAllows("super_admin", "platform")).toBe(false)
  })

  it("keeps platform staff in the console", () => {
    expect(portalAllows("platform_owner", "admin")).toBe(false)
    expect(portalAllows("platform_support", "platform")).toBe(true)
  })

  it("keeps each institute role in its own portal", () => {
    expect(portalAllows("student", "trainer")).toBe(false)
    expect(portalAllows("super_admin", "admin")).toBe(true)
    expect(portalAllows("parent", "parent")).toBe(true)
    expect(portalAllows("parent", "student")).toBe(false)
  })
})

describe("isPlatformRole", () => {
  it("recognises platform roles only", () => {
    expect(isPlatformRole("platform_billing")).toBe(true)
    expect(isPlatformRole("admin")).toBe(false)
  })
})

describe("homeForRole", () => {
  it("sends each person to their portal's home", () => {
    expect(homeForRole("parent")).toBe("/parent")
    expect(homeForRole("accounts")).toBe("/admin")
    expect(homeForRole("platform_owner")).toBe("/platform")
  })
})
