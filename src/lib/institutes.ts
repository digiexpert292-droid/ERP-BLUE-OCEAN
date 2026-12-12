import { plans, type ModuleId, type PlanId } from "@/lib/modules"
import type { Tenant } from "@/lib/tenancy"

// Institutes known to the app. Only Blue Ocean for now (Sohaib, 2026-11-13);
// more institutes come from the database later.

const planModules = (id: PlanId): ModuleId[] =>
  plans.find((p) => p.id === id)!.modules

const limits = (students: number) => ({
  students,
  staff: Math.ceil(students / 10),
  storageGb: Math.ceil(students / 20),
  aiCredits: 0,
})

export const tenants: Tenant[] = [
  {
    id: "t-blue-ocean",
    slug: "blue-ocean",
    type: "academy",
    status: "active",
    planId: "enterprise",
    modules: planModules("enterprise"),
    branding: {
      displayName: "Blue Ocean Campus",
      wordmark: "BLUE OCEAN",
      tagline: "Campus",
      subline: "International Qualifications",
      legalName: "Blue Ocean International Qualifications",
      logo: "/logo.png",
      accent: "navy",
    },
    settings: {
      currency: "PKR",
      timeZone: "Asia/Karachi",
      locale: "en",
      studentIdPrefix: "BO-",
      portalUrl: "https://campus.studyblueocean.com",
      supportEmail: "info@studyblueocean.com",
      website: "https://studyblueocean.com",
      address: "G.T. Road, Gujranwala, Punjab, Pakistan",

      phone: "+92 321 9594700",
      bank: {
        title: "Blue Ocean International Qualifications",
        bank: "Meezan Bank, G.T. Road Gujranwala",
        iban: "PK00 MEZN 0000 0000 0000 0000",
      },
    },
    campuses: [
      {
        id: "boc-gjw",
        tenantId: "t-blue-ocean",
        name: "Gujranwala",
        code: "GJW",
        city: "Gujranwala",
      },
    ],
    limits: { ...limits(600), aiCredits: 50_000 },
  },
]

/** Sub-domains that differ from the slug (none while Blue Ocean is the only institute). */
const aliases: Record<string, string> = {}

export function tenantBySlug(slug: string): Tenant | undefined {
  const real = aliases[slug] ?? slug
  return tenants.find((t) => t.slug === real)
}

/** Sub-domain used to open an institute (`<sub-domain>.localhost:3000`). */
export function subdomainFor(slug: string): string {
  return Object.entries(aliases).find(([, s]) => s === slug)?.[0] ?? slug
}
