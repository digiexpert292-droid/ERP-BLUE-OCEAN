import { plans, type ModuleId, type PlanId } from "@/lib/modules"
import type { Tenant } from "@/lib/tenancy"

// Sample institutes for the SaaS build. Blue Ocean keeps the values that were
// hardcoded in the single-institute app, so its screens look the same.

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
      {
        id: "boc-ksa",
        tenantId: "t-blue-ocean",
        name: "Online KSA",
        code: "KSA",
        city: "Riyadh",
        currency: "SAR",
        timeZone: "Asia/Riyadh",
      },
    ],
    limits: { ...limits(600), aiCredits: 50_000 },
  },
  {
    id: "t-green-valley",
    slug: "green-valley",
    type: "school",
    status: "active",
    planId: "growth",
    modules: planModules("growth"),
    branding: {
      displayName: "Green Valley School",
      wordmark: "GREEN VALLEY",
      tagline: "School System",
      subline: "School System",
      legalName: "Green Valley School System",
      logo: "/logo.png",
      accent: "emerald",
    },
    settings: {
      currency: "PKR",
      timeZone: "Asia/Karachi",
      locale: "en",
      studentIdPrefix: "GV-",
      portalUrl: "https://greenvalley.campus.studyblueocean.com",
      supportEmail: "office@greenvalley.edu.pk",
      website: "https://greenvalley.edu.pk",
      address: "Main Boulevard, Lahore, Pakistan",

      phone: "+92 42 3500 1122",
    },
    campuses: [
      {
        id: "gv-main",
        tenantId: "t-green-valley",
        name: "Main Campus",
        code: "MAIN",
        city: "Lahore",
      },
      {
        id: "gv-dha",
        tenantId: "t-green-valley",
        name: "DHA Campus",
        code: "DHA",
        city: "Lahore",
      },
      {
        id: "gv-gjw",
        tenantId: "t-green-valley",
        name: "Gujranwala Campus",
        code: "GJW",
        city: "Gujranwala",
      },
    ],
    limits: limits(1800),
  },
  {
    id: "t-apex-college",
    slug: "apex-college",
    type: "college",
    status: "active",
    planId: "pro",
    modules: planModules("pro"),
    branding: {
      displayName: "Apex College",
      wordmark: "APEX",
      tagline: "College",
      subline: "College of Management Sciences",
      legalName: "Apex College of Management Sciences",
      logo: "/logo.png",
      accent: "violet",
    },
    settings: {
      currency: "PKR",
      timeZone: "Asia/Karachi",
      locale: "en",
      studentIdPrefix: "APX-",
      portalUrl: "https://apex-college.campus.studyblueocean.com",
      supportEmail: "registrar@apex.edu.pk",
      website: "https://apex.edu.pk",
      address: "Blue Area, Islamabad, Pakistan",

      phone: "+92 51 2800 300",
    },
    campuses: [
      {
        id: "apx-isb",
        tenantId: "t-apex-college",
        name: "Islamabad",
        code: "ISB",
        city: "Islamabad",
      },
    ],
    limits: limits(900),
  },
  {
    id: "t-skillup",
    slug: "skillup",
    type: "coaching",
    status: "trial",
    planId: "starter",
    modules: planModules("starter"),
    branding: {
      displayName: "SkillUp Coaching",
      wordmark: "SKILLUP",
      tagline: "Coaching",
      subline: "Coaching Centre",
      legalName: "SkillUp Coaching Centre",
      logo: "/logo.png",
      accent: "teal",
    },
    settings: {
      currency: "PKR",
      timeZone: "Asia/Karachi",
      locale: "en",
      studentIdPrefix: "SU-",
      portalUrl: "https://skillup.campus.studyblueocean.com",
      supportEmail: "hello@skillup.pk",
      website: "https://skillup.pk",
      address: "Kohinoor City, Faisalabad, Pakistan",

      phone: "+92 41 8700 456",
    },
    campuses: [
      {
        id: "su-fsd",
        tenantId: "t-skillup",
        name: "Faisalabad",
        code: "FSD",
        city: "Faisalabad",
      },
    ],
    limits: limits(150),
  },
  {
    id: "t-al-noor",
    slug: "al-noor",
    type: "academy",
    status: "active",
    planId: "growth",
    modules: planModules("growth"),
    branding: {
      displayName: "Al-Noor Academy",
      wordmark: "AL-NOOR",
      tagline: "Academy",
      subline: "Training Academy",
      legalName: "Al-Noor Training Academy",
      logo: "/logo.png",
      accent: "ocean",
    },
    settings: {
      currency: "SAR",
      timeZone: "Asia/Riyadh",
      locale: "ar",
      studentIdPrefix: "AN-",
      portalUrl: "https://al-noor.campus.studyblueocean.com",
      supportEmail: "info@alnoor.sa",
      website: "https://alnoor.sa",
      address: "Olaya, Riyadh, Saudi Arabia",

      phone: "+966 11 400 2200",
    },
    campuses: [
      {
        id: "an-ruh",
        tenantId: "t-al-noor",
        name: "Riyadh",
        code: "RUH",
        city: "Riyadh",
        currency: "SAR",
        timeZone: "Asia/Riyadh",
      },
    ],
    limits: limits(400),
  },
]

/** Sub-domains that differ from the slug (sub-domains have no dashes by habit). */
const aliases: Record<string, string> = {
  greenvalley: "green-valley",
  apex: "apex-college",
  alnoor: "al-noor",
}

export function tenantBySlug(slug: string): Tenant | undefined {
  const real = aliases[slug] ?? slug
  return tenants.find((t) => t.slug === real)
}

/** Sub-domain used to open an institute (`greenvalley.localhost:3000`). */
export function subdomainFor(slug: string): string {
  return Object.entries(aliases).find(([, s]) => s === slug)?.[0] ?? slug
}
