import type { ModuleId } from "@/lib/modules"
import type { Tenant } from "@/lib/tenancy"

// Sample institutes for the SaaS build. Blue Ocean keeps the values that were
// hardcoded in the single-institute app, so its screens look the same.

const everything: ModuleId[] = [
  "core",
  "lms",
  "assessments",
  "attendance",
  "timetable",
  "communication",
  "events",
  "fees",
  "fee-challans",
  "accounting",
  "exams",
  "certificates",
  "hr",
  "payroll",
  "reports",
  "admissions",
  "parent-portal",
  "library",
  "transport",
  "hostel",
  "inventory",
  "frontoffice",
  "health",
  "behaviour",
  "storefront",
  "ai",
]

const starter: ModuleId[] = [
  "core",
  "lms",
  "assessments",
  "attendance",
  "timetable",
  "communication",
  "events",
]
const growth: ModuleId[] = [
  ...starter,
  "fees",
  "exams",
  "parent-portal",
  "admissions",
]
const pro: ModuleId[] = [
  ...growth,
  "accounting",
  "hr",
  "payroll",
  "certificates",
  "reports",
  "library",
]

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
    modules: everything,
    branding: {
      displayName: "Blue Ocean Campus",
      wordmark: "BLUE OCEAN",
      tagline: "Campus",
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
    modules: growth,
    branding: {
      displayName: "Green Valley School",
      wordmark: "GREEN VALLEY",
      tagline: "School System",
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
    modules: pro,
    branding: {
      displayName: "Apex College",
      wordmark: "APEX",
      tagline: "College",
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
    modules: starter,
    branding: {
      displayName: "SkillUp Coaching",
      wordmark: "SKILLUP",
      tagline: "Coaching",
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
    modules: growth,
    branding: {
      displayName: "Al-Noor Academy",
      wordmark: "AL-NOOR",
      tagline: "Academy",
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
