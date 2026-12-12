import { describe, expect, it } from "vitest"
import { subdomainFor, tenantBySlug, tenants } from "@/lib/institutes"

describe("institutes", () => {
  it("has only Blue Ocean", () => {
    expect(tenants.map((t) => t.slug)).toEqual(["blue-ocean"])
  })

  it("opens Blue Ocean on its own slug", () => {
    expect(tenantBySlug(subdomainFor("blue-ocean"))?.slug).toBe("blue-ocean")
    expect(tenantBySlug("greenvalley")).toBeUndefined()
  })
})
