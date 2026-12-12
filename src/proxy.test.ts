import * as staticInfo from "next/dist/build/analysis/get-page-static-info"
import { describe, expect, it, vi } from "vitest"
import { config } from "@/proxy"

// The matcher needs no database; the module lookup is replaced.
vi.mock("@/server/tenants/modules-cache", () => ({
  enabledModulesFor: vi.fn(),
}))

// Internal Next.js helper; it exists at runtime but is not in the published types.
const { getMiddlewareMatchers } = staticInfo as unknown as {
  getMiddlewareMatchers: (
    matcher: string[],
    nextConfig: object,
  ) => { regexp: string }[]
}

// Compiles the matcher the same way Next.js does, so a bad pattern (one that
// silently matches nothing) fails here instead of turning every page into a 404.
const matchers = getMiddlewareMatchers(config.matcher, {})
const runsOn = (path: string) =>
  matchers.some((m) => new RegExp(m.regexp).test(path))

describe("proxy matcher", () => {
  it("runs on sign-in and portal pages", () => {
    for (const path of ["/login", "/admin", "/admin/students", "/student"])
      expect(runsOn(path)).toBe(true)
  })

  it("runs on the internal institute path so it cannot skip the guard", () => {
    expect(runsOn("/blue-ocean/admin")).toBe(true)
  })

  it("skips Next.js assets, files and API routes", () => {
    for (const path of ["/_next/static/x.js", "/logo.png", "/api/health"])
      expect(runsOn(path)).toBe(false)
  })
})
