import type { Currency } from "@/lib/format"
import type { ModuleId, PlanId } from "@/lib/modules"

// Institutes (tenants) and their campuses. Data-free: types and pure helpers only;
// the sample institutes live in `lib/mock/tenants.ts`.

export type InstituteType =
  "academy" | "school" | "college" | "coaching" | "corporate"
export type TenantStatus = "trial" | "active" | "past_due" | "suspended"

export type Campus = {
  id: string
  tenantId: string
  name: string
  code: string
  city: string
  currency?: Currency
  timeZone?: string
}

export type TenantBranding = {
  displayName: string
  wordmark: string
  tagline: string
  legalName: string
  logo: string
  accent: "navy" | "ocean" | "teal" | "emerald" | "violet"
}

export type TenantSettings = {
  currency: Currency
  timeZone: string
  locale: "en" | "ur" | "ar"
  studentIdPrefix: string
  portalUrl: string
  supportEmail: string
  bank?: { title: string; bank: string; iban: string }
}

export type Tenant = {
  id: string
  slug: string
  type: InstituteType
  status: TenantStatus
  planId: PlanId
  modules: ModuleId[]
  branding: TenantBranding
  settings: TenantSettings
  campuses: Campus[]
  limits: {
    students: number
    staff: number
    storageGb: number
    aiCredits: number
  }
}

export const DEFAULT_TENANT = "blue-ocean"

/** Domains the product is served on; an institute is the sub-domain in front. */
export const ROOT_DOMAINS = ["localhost", "campus.studyblueocean.com"]

/** Path prefix that no institute owns, so the institute layout answers 404. */
export const UNKNOWN_TENANT = "unknown-institute"

/** Institute slug from the request host, or null when the host is not ours. */
export function resolveTenantSlug(host: string | null): string | null {
  if (!host) return DEFAULT_TENANT
  const name = host.split(":")[0]!.toLowerCase()
  for (const root of ROOT_DOMAINS) {
    if (name === root) return DEFAULT_TENANT
    if (name.endsWith(`.${root}`)) {
      const sub = name.slice(0, -root.length - 1)
      return sub === "www" ? DEFAULT_TENANT : sub
    }
  }
  return null
}

const passThrough = ["/_next", "/api", "/platform"]

/** Internal path to rewrite a request to, or null to serve it as is. */
export function tenantRewrite(
  pathname: string,
  host: string | null,
): string | null {
  if (passThrough.some((p) => pathname === p || pathname.startsWith(`${p}/`)))
    return null
  if (pathname.split("/").pop()!.includes(".")) return null
  const slug = resolveTenantSlug(host) ?? UNKNOWN_TENANT
  return `/${slug}${pathname === "/" ? "" : pathname}`
}
