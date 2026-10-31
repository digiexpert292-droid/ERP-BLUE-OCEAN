import { moduleDefs, plans, type ModuleId, type PlanId } from "@/lib/modules"
import type { InstituteType, TenantStatus } from "@/lib/tenancy"

// Rules for the product owner's console: what an institute pays, how modules switch
// on and off together, and how close it is to its limits. Data-free.

/** Monthly bill: students × plan price, never below the plan minimum, plus add-ons. */
export function monthlyBill(
  planId: PlanId,
  activeStudents: number,
  addOns = 0,
): number {
  const plan = plans.find((p) => p.id === planId)!
  return Math.max(plan.minimum, activeStudents * plan.pricePerStudent) + addOns
}

const order = moduleDefs.map((m) => m.id)
const depsOf = (id: ModuleId) =>
  moduleDefs.find((m) => m.id === id)?.dependsOn ?? []

/**
 * Switching a module on brings the modules it needs; switching it off takes
 * every module that needs it. Core always stays on.
 */
export function toggleModule(
  current: ModuleId[],
  id: ModuleId,
  on: boolean,
): ModuleId[] {
  const next = new Set<ModuleId>(current)
  if (on) {
    const add = (m: ModuleId) => {
      if (next.has(m)) return
      next.add(m)
      depsOf(m).forEach(add)
    }
    next.delete(id)
    add(id)
  } else if (id !== "core") {
    const remove = (m: ModuleId) => {
      if (!next.delete(m)) return
      order.filter((d) => depsOf(d).includes(m)).forEach(remove)
    }
    remove(id)
  }
  next.add("core")
  return order.filter((m) => next.has(m))
}

export function usagePercent(used: number, limit: number): number {
  return limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0
}

export type HealthTone = "success" | "warning" | "danger"

export function usageTone(percent: number): HealthTone {
  return percent < 75 ? "success" : percent < 90 ? "warning" : "danger"
}

export function trialDaysLeft(trialEnds: string, today: string): number {
  return Math.max(
    0,
    Math.round((Date.parse(trialEnds) - Date.parse(today)) / 86_400_000),
  )
}

export const tenantStatusLabel: Record<TenantStatus, string> = {
  trial: "Trial",
  active: "Active",
  past_due: "Past due",
  suspended: "Suspended",
}

export const tenantStatusTone: Record<
  TenantStatus,
  "success" | "warning" | "danger" | "neutral"
> = {
  trial: "warning",
  active: "success",
  past_due: "danger",
  suspended: "neutral",
}

export const instituteTypeLabel: Record<InstituteType, string> = {
  academy: "Academy",
  school: "School",
  college: "College",
  coaching: "Coaching centre",
  corporate: "Corporate training",
}

const SUBDOMAIN_MAX = 20

/** Sub-domain from an institute name: a–z and 0–9 only, numbered until free. */
export function suggestSubdomain(name: string, taken: string[]): string {
  const base = name.toLowerCase().replace(/[^a-z0-9]/g, "") || "institute"
  const used = new Set(taken)
  let candidate = base.slice(0, SUBDOMAIN_MAX)
  for (let n = 2; used.has(candidate); n++) {
    const suffix = String(n)
    candidate = base.slice(0, SUBDOMAIN_MAX - suffix.length) + suffix
  }
  return candidate
}
