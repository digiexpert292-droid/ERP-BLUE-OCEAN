import * as staticInfo from "next/dist/build/analysis/get-page-static-info"
import { NextRequest, type NextFetchEvent } from "next/server"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { config, proxy } from "@/proxy"
import { enabledModulesFor } from "@/server/tenants/modules-cache"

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

describe("proxy module check", () => {
  const lookup = vi.mocked(enabledModulesFor)
  const waitUntil = vi.fn()
  const open = (path: string) =>
    proxy(
      new NextRequest(`http://localhost:3000${path}`, {
        headers: { host: "localhost:3000", cookie: "bo.session_token=x" },
      }),
      { waitUntil } as unknown as NextFetchEvent,
    )
  const target = (r: Response) => r.headers.get("x-middleware-rewrite")

  beforeEach(() => {
    lookup.mockReset()
    waitUntil.mockReset()
  })

  it("answers sign-in without waiting for a sleeping database", async () => {
    lookup.mockReturnValue(new Promise(() => {}))
    expect(target(await open("/login"))).toMatch(/\/login$/)
    // The database is still woken, in the background.
    expect(waitUntil).toHaveBeenCalledOnce()
  })

  it("still locks a page whose module is switched off", async () => {
    lookup.mockResolvedValue(new Set())
    expect(target(await open("/admin/finance"))).toMatch(/\/locked\/fees$/)
    expect(waitUntil).not.toHaveBeenCalled()
  })
})
