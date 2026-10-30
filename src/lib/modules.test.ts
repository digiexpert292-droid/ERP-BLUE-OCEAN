import { describe, expect, it } from "vitest"
import {
  enabledModules,
  hasModule,
  moduleDefs,
  moduleForPath,
  plans,
} from "@/lib/modules"

describe("enabledModules", () => {
  it("drops a module whose dependency is missing and always keeps core", () => {
    const on = enabledModules(["fee-challans"])
    expect(on.has("fee-challans")).toBe(false)
    expect(on.has("core")).toBe(true)
  })

  it("keeps a module when its dependency is bought too", () => {
    const on = enabledModules(["fees", "fee-challans"])
    expect(on.has("fees")).toBe(true)
    expect(on.has("fee-challans")).toBe(true)
  })
})

describe("hasModule", () => {
  it("is false for a module the institute did not buy", () => {
    expect(hasModule({ modules: ["lms"] }, "fees")).toBe(false)
  })
})

describe("moduleForPath", () => {
  it("finds the module of a detail page", () => {
    expect(moduleForPath("/admin/finance/invoices/INV-2026-0412")).toBe("fees")
  })

  it("prefers the longest matching prefix", () => {
    expect(moduleForPath("/admin/finance/payroll/2026-10")).toBe("payroll")
  })

  it("returns null for core screens that are always on", () => {
    expect(moduleForPath("/admin/students")).toBeNull()
  })
})

describe("registry integrity", () => {
  it("has no plan with a broken dependency", () => {
    for (const p of plans)
      expect([...enabledModules(p.modules)].sort()).toEqual(
        [...new Set<string>(["core", ...p.modules])].sort(),
      )
  })

  it("only depends on modules that exist", () => {
    const ids = new Set(moduleDefs.map((m) => m.id))
    for (const m of moduleDefs)
      for (const d of m.dependsOn) expect(ids).toContain(d)
  })
})
