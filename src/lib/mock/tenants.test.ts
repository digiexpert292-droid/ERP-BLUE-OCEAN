import { describe, expect, it } from "vitest"
import { subdomainFor, tenantBySlug } from "@/lib/mock/tenants"

describe("sub-domains", () => {
  it("round-trips every alias", () => {
    for (const slug of ["green-valley", "apex-college", "al-noor", "skillup"])
      expect(tenantBySlug(subdomainFor(slug))?.slug).toBe(slug)
  })

  it("uses the short alias where one exists", () => {
    expect(subdomainFor("green-valley")).toBe("greenvalley")
  })
})
