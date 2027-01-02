import type { Currency } from "@/lib/format"
import { enabledModules, type ModuleId, type PlanId } from "@/lib/modules"
import { PRODUCT } from "@/lib/product"
import { termsFor, type Terms } from "@/lib/terms"

// Institutes (tenants) and their campuses. Data-free: types and pure helpers only;
// the seeded institute lives in `lib/institutes.ts`.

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
  /** Second line under the wordmark on printed documents. */
  subline: string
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
  website: string
  address: string
  phone: string
  bank?: { title: string; bank: string; iban: string }
  /** Who counts as a fee defaulter; defaults to 30 days and any amount. */
  defaulterRule?: { minDaysOverdue: number; minAmount: number }
  /** Staff office hours (Settings › Institute); 09:00–17:00, 15 min grace when unset. */
  officeHours?: { start: string; end: string; graceMinutes: number }
  /** AI features switched off in Settings › AI. */
  aiOff?: ("assistant" | "quiz" | "feedback" | "summary" | "at-risk")[]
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

/**
 * The product domains plus the host of the live address (BETTER_AUTH_URL), so
 * a deploy such as `erp-blue-ocean.vercel.app` serves the default institute
 * before the real domain is set up.
 */
export function rootDomainsFor(authUrl: string | undefined): string[] {
  const roots = [...PRODUCT.rootDomains]
  if (!authUrl) return roots
  try {
    const host = new URL(authUrl).hostname.toLowerCase()
    if (!roots.includes(host)) roots.push(host)
  } catch {
    // Not a valid URL: the product domains only.
  }
  return roots
}

export const ROOT_DOMAINS = rootDomainsFor(process.env.BETTER_AUTH_URL)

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

/** The product's own host for a request host: `greenvalley.localhost:3000` → `localhost:3000`. */
export function rootHostFor(host: string): string {
  const [name, port] = host.toLowerCase().split(":")
  const root =
    ROOT_DOMAINS.find((r) => name === r || name!.endsWith(`.${r}`)) ?? name!
  return port ? `${root}:${port}` : root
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

/**
 * The address printed on certificates: the live site when this institute is
 * served there, so the QR code always opens; else the one in its settings.
 */
export function verifyBaseFor(
  tenant: Pick<Tenant, "slug" | "settings">,
  liveUrl = process.env.BETTER_AUTH_URL,
): string {
  try {
    const url = new URL(liveUrl ?? "")
    if (resolveTenantSlug(url.host) === tenant.slug) return url.origin
  } catch {
    // No valid live address: the settings decide.
  }
  return tenant.settings.portalUrl
}

/** What client components may know about the current institute. */
export type ClientTenant = Pick<
  Tenant,
  "slug" | "type" | "branding" | "settings" | "campuses"
> & {
  modules: ModuleId[]
  terms: Terms
  aiCredits: number
  /** Where certificate QR codes point. */
  verifyBase: string
}

export function toClientTenant(t: Tenant): ClientTenant {
  return {
    slug: t.slug,
    type: t.type,
    branding: t.branding,
    settings: t.settings,
    campuses: t.campuses,
    modules: [...enabledModules(t.modules)],
    terms: termsFor(t.type),
    aiCredits: t.limits.aiCredits,
    verifyBase: verifyBaseFor(t),
  }
}

const portalSegments = new Set(["admin", "trainer", "student", "parent"])

/** Visible portal path: drops the institute segment the rewrite adds on the server. */
export function portalPath(pathname: string): string {
  const [, first, second] = pathname.split("/")
  return first && !portalSegments.has(first) && portalSegments.has(second ?? "")
    ? pathname.slice(first.length + 1)
    : pathname
}
