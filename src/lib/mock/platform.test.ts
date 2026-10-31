import { describe, expect, it } from "vitest"
import {
  platformInvoices,
  revenueByMonth,
  statsFor,
  tenantStats,
} from "@/lib/mock/platform"
import { tenants } from "@/lib/mock/tenants"
import { monthlyBill } from "@/lib/platform-rules"

describe("platform sample data", () => {
  it("has stats for every institute", () => {
    expect(tenantStats.map((s) => s.slug).sort()).toEqual(
      tenants.map((t) => t.slug).sort(),
    )
  })

  it("bills nothing during a trial", () => {
    expect(statsFor("skillup")!.mrr).toBe(0)
  })

  it("bills paying institutes by their plan", () => {
    const s = statsFor("blue-ocean")!
    expect(s.mrr).toBe(monthlyBill("enterprise", s.activeStudents, s.addOns))
  })

  it("only invoices known institutes, none for trials", () => {
    const slugs = new Set(tenants.map((t) => t.slug))
    expect(platformInvoices.every((i) => slugs.has(i.slug))).toBe(true)
    expect(platformInvoices.some((i) => i.slug === "skillup")).toBe(false)
  })

  it("ends the revenue trend at this month's recurring revenue", () => {
    const total = tenantStats.reduce((sum, s) => sum + s.mrr, 0)
    expect(revenueByMonth.at(-1)!.mrr).toBe(total)
  })
})
