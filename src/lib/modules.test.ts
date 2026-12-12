import { describe, expect, it } from "vitest"
import {
  enabledModules,
  hasModule,
  lockedModuleFor,
  moduleDefs,
  moduleForPath,
  plans,
  type ModuleId,
} from "@/lib/modules"

describe("lockedModuleFor", () => {
  const set = (...ids: ModuleId[]) => new Set<ModuleId>(ids)

  it("locks a path whose module is off", () => {
    expect(lockedModuleFor("/catalog", set("lms"))).toBe("storefront")
    expect(lockedModuleFor("/admin/finance/payroll", set("fees", "hr"))).toBe(
      "payroll",
    )
  })

  it("never locks core screens, sign-in, or modules that are on", () => {
    expect(lockedModuleFor("/admin/students", set())).toBeNull()
    expect(lockedModuleFor("/login", set())).toBeNull()
    expect(
      lockedModuleFor("/catalog", set("lms", "fees", "storefront")),
    ).toBeNull()
  })
})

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

  it("gates the accounting screens", () => {
    expect(moduleForPath("/admin/accounting/vouchers")).toBe("accounting")
  })

  it("gates the library, health and behaviour screens and portal pages", () => {
    expect(moduleForPath("/admin/books/circulation")).toBe("library")
    expect(moduleForPath("/student/library")).toBe("library")
    expect(moduleForPath("/admin/health/visits")).toBe("health")
    expect(moduleForPath("/admin/behaviour/houses")).toBe("behaviour")
    expect(moduleForPath("/admin/library")).toBe("lms")
  })

  it("sells library, health and behaviour in Pro but not Growth", () => {
    const pro = plans.find((p) => p.id === "pro")!.modules
    const growth = plans.find((p) => p.id === "growth")!.modules
    for (const id of ["library", "health", "behaviour"] as const) {
      expect(pro).toContain(id)
      expect(growth).not.toContain(id)
    }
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
