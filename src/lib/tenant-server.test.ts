import { describe, expect, it } from "vitest"
import { getTenantBySlug } from "@/lib/tenant-server"

describe("getTenantBySlug", () => {
  it("throws Next's not-found error for an unknown institute", () => {
    expect(() => getTenantBySlug("unknown-institute")).toThrow()
  })

  it("resolves a sub-domain alias to the institute", () => {
    expect(getTenantBySlug("greenvalley").slug).toBe("green-valley")
  })
})
