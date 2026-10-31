import type { PlanId } from "@/lib/modules"
import { platformUsers } from "@/lib/mock/users"
import { tenants } from "@/lib/mock/tenants"
import type { Tenant } from "@/lib/tenancy"
import { monthlyBill } from "@/lib/platform-rules"
import type { PlatformRole } from "@/lib/rbac"

// Sample data for the product owner's console: how each institute uses the
// product and what it pays. Amounts are PKR (the product bills in PKR).

export type TenantStats = {
  slug: string
  activeStudents: number
  staff: number
  storageGb: number
  aiCredits: number
  lastActive: string
  createdOn: string
  trialEnds?: string
  /** Monthly recurring revenue: the plan bill, 0 during a trial. */
  mrr: number
  addOns: number
}

const usage: Omit<TenantStats, "mrr">[] = [
  {
    slug: "blue-ocean",
    activeStudents: 412,
    staff: 38,
    storageGb: 18,
    aiCredits: 21_400,
    lastActive: "2026-10-28 09:42",
    createdOn: "2025-09-01",
    addOns: 0,
  },
  {
    slug: "green-valley",
    activeStudents: 1420,
    staff: 128,
    storageGb: 61,
    aiCredits: 0,
    lastActive: "2026-10-28 08:15",
    createdOn: "2026-02-12",
    addOns: 0,
  },
  {
    slug: "apex-college",
    activeStudents: 840,
    staff: 71,
    storageGb: 43,
    aiCredits: 0,
    lastActive: "2026-10-27 17:30",
    createdOn: "2026-04-03",
    addOns: 5_000,
  },
  {
    slug: "skillup",
    activeStudents: 64,
    staff: 6,
    storageGb: 1,
    aiCredits: 0,
    lastActive: "2026-10-26 19:05",
    createdOn: "2026-10-14",
    trialEnds: "2026-11-10",
    addOns: 0,
  },
  {
    slug: "al-noor",
    activeStudents: 310,
    staff: 29,
    storageGb: 12,
    aiCredits: 0,
    lastActive: "2026-10-28 07:50",
    createdOn: "2026-07-08",
    addOns: 0,
  },
]

export const tenantStats: TenantStats[] = usage.map((u) => {
  const t = tenants.find((x) => x.slug === u.slug)!
  return {
    ...u,
    mrr:
      t.status === "trial"
        ? 0
        : monthlyBill(t.planId, u.activeStudents, u.addOns),
  }
})

export function statsFor(slug: string): TenantStats | undefined {
  return tenantStats.find((s) => s.slug === slug)
}

/** The console addresses institutes by slug only (sub-domain aliases are for portals). */
export function platformTenantBySlug(slug: string): Tenant | undefined {
  return tenants.find((t) => t.slug === slug)
}

export type PlatformInvoice = {
  id: string
  slug: string
  month: string
  amount: number
  status: "Paid" | "Due" | "Overdue" | "Void"
  paidOn?: string
}

const months = [
  { month: "2026-05", label: "May" },
  { month: "2026-06", label: "Jun" },
  { month: "2026-07", label: "Jul" },
  { month: "2026-08", label: "Aug" },
  { month: "2026-09", label: "Sep" },
  { month: "2026-10", label: "Oct" },
]
// Institutes grew into this month's numbers.
const growth = [0.86, 0.89, 0.92, 0.95, 0.97, 1]

/** October is still open: Green Valley is due, Apex is late. */
const octoberStatus: Record<string, PlatformInvoice["status"]> = {
  "green-valley": "Due",
  "apex-college": "Overdue",
}

export const platformInvoices: PlatformInvoice[] = months.flatMap(
  ({ month }, i) =>
    tenantStats
      .filter((s) => s.mrr > 0 && s.createdOn.slice(0, 7) <= month)
      .map((s, n) => {
        const status =
          month === "2026-10" ? (octoberStatus[s.slug] ?? "Paid") : "Paid"
        return {
          id: `INV-${month.replace("-", "")}-${String(n + 1).padStart(2, "0")}`,
          slug: s.slug,
          month,
          amount: Math.round((s.mrr * growth[i]) / 100) * 100,
          status,
          paidOn: status === "Paid" ? `${month}-0${3 + n}` : undefined,
        }
      }),
)

export const revenueByMonth: {
  month: string
  label: string
  mrr: number
  newInstitutes: number
}[] = months.map(({ month, label }) => ({
  month,
  label,
  mrr: platformInvoices
    .filter((i) => i.month === month)
    .reduce((sum, i) => sum + i.amount, 0),
  newInstitutes: tenantStats.filter((s) => s.createdOn.startsWith(month))
    .length,
}))

export type SupportTicket = {
  id: string
  slug: string
  subject: string
  priority: "Low" | "Normal" | "High"
  status: "Open" | "Waiting" | "Resolved"
  opened: string
  by: string
}

export const supportTickets: SupportTicket[] = [
  {
    id: "ST-1042",
    slug: "green-valley",
    subject: "Fee challan print cuts off the bank details",
    priority: "High",
    status: "Open",
    opened: "2026-10-27 16:40",
    by: "Imran Qureshi",
  },
  {
    id: "ST-1041",
    slug: "apex-college",
    subject: "Need 60 more student seats before mid-terms",
    priority: "Normal",
    status: "Open",
    opened: "2026-10-27 11:05",
    by: "Dr. Nadia Rehman",
  },
  {
    id: "ST-1039",
    slug: "skillup",
    subject: "How do we import students from Excel?",
    priority: "Normal",
    status: "Waiting",
    opened: "2026-10-25 14:20",
    by: "Kamran Iqbal",
  },
  {
    id: "ST-1036",
    slug: "al-noor",
    subject: "Arabic names show in the wrong order on certificates",
    priority: "High",
    status: "Waiting",
    opened: "2026-10-22 10:12",
    by: "Abdullah Al-Harbi",
  },
  {
    id: "ST-1031",
    slug: "blue-ocean",
    subject: "Add a second campus admin for Riyadh",
    priority: "Low",
    status: "Resolved",
    opened: "2026-10-18 09:30",
    by: "Ayesha Khan",
  },
  {
    id: "ST-1027",
    slug: "green-valley",
    subject: "Parents not receiving SMS for absences",
    priority: "Normal",
    status: "Resolved",
    opened: "2026-10-14 08:55",
    by: "Imran Qureshi",
  },
]

export type ReleaseNote = {
  id: string
  title: string
  body: string
  audience: "All" | PlanId
  kind: "Release" | "Maintenance" | "Notice"
  status: "Sent" | "Scheduled" | "Draft"
  at: string
}

export const releaseNotes: ReleaseNote[] = [
  {
    id: "RN-014",
    title: "Scheduled maintenance on Sunday night",
    body: "The portal will be read-only from 02:00 to 03:00 (PKT) for a database upgrade.",
    audience: "All",
    kind: "Maintenance",
    status: "Scheduled",
    at: "2026-11-01 02:00",
  },
  {
    id: "RN-013",
    title: "AI lesson planner for Enterprise",
    body: "Trainers can draft lesson plans and quizzes from a course outline.",
    audience: "enterprise",
    kind: "Release",
    status: "Sent",
    at: "2026-10-20 10:00",
  },
  {
    id: "RN-012",
    title: "Fee challans with bank QR codes",
    body: "Challans now carry a QR code parents can scan in their banking app.",
    audience: "All",
    kind: "Release",
    status: "Sent",
    at: "2026-10-06 10:00",
  },
  {
    id: "RN-015",
    title: "New price list from January",
    body: "Draft: per-student prices for the Growth plan change on 1 January.",
    audience: "growth",
    kind: "Notice",
    status: "Draft",
    at: "2026-10-28 12:00",
  },
]

const lastActive: Record<string, string> = {
  "P-001": "2026-10-28 09:55",
  "P-002": "2026-10-28 09:20",
  "P-003": "2026-10-27 18:10",
}

export const platformTeam: {
  id: string
  name: string
  email: string
  role: PlatformRole
  lastActive: string
  twoFactor: boolean
}[] = platformUsers.map((u) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
  lastActive: lastActive[u.id] ?? "—",
  twoFactor: u.twoFactor,
}))

export const platformAudit: {
  id: string
  time: string
  who: string
  action: string
  target: string
}[] = [
  {
    id: "A-210",
    time: "2026-10-28 09:51",
    who: "Sohaib Akram",
    action: "Turned on module AI tutor",
    target: "blue-ocean",
  },
  {
    id: "A-209",
    time: "2026-10-28 09:20",
    who: "Zara Malik",
    action: "Replied to ticket ST-1042",
    target: "green-valley",
  },
  {
    id: "A-208",
    time: "2026-10-27 18:02",
    who: "Hassan Raza",
    action: "Sent payment reminder for INV-202610-03",
    target: "apex-college",
  },
  {
    id: "A-207",
    time: "2026-10-27 12:30",
    who: "Sohaib Akram",
    action: "Raised student limit to 900",
    target: "apex-college",
  },
  {
    id: "A-206",
    time: "2026-10-20 10:00",
    who: "Sohaib Akram",
    action: "Sent announcement RN-013",
    target: "All institutes",
  },
  {
    id: "A-205",
    time: "2026-10-14 15:12",
    who: "Zara Malik",
    action: "Created institute (Starter trial)",
    target: "skillup",
  },
  {
    id: "A-204",
    time: "2026-10-03 11:40",
    who: "Hassan Raza",
    action: "Marked invoice INV-202610-01 paid",
    target: "blue-ocean",
  },
]

export const featureFlags: {
  key: string
  label: string
  description: string
  enabled: boolean
  rollout: "All" | "Beta institutes" | "Internal"
}[] = [
  {
    key: "ai-tutor",
    label: "AI tutor for students",
    description: "Students ask questions about their course material.",
    enabled: true,
    rollout: "Beta institutes",
  },
  {
    key: "parent-app",
    label: "Parent mobile app",
    description: "Fees, attendance and results in a phone app for parents.",
    enabled: false,
    rollout: "Internal",
  },
  {
    key: "challan-qr",
    label: "Bank QR on challans",
    description: "QR code on fee challans for one-scan payment.",
    enabled: true,
    rollout: "All",
  },
  {
    key: "new-timetable",
    label: "Drag-and-drop timetable",
    description: "Rebuilt timetable editor with clash warnings.",
    enabled: true,
    rollout: "Internal",
  },
  {
    key: "whatsapp",
    label: "WhatsApp notices",
    description: "Send absence and fee notices on WhatsApp.",
    enabled: false,
    rollout: "Beta institutes",
  },
]

const aiFeatures = [
  { feature: "Lesson planner", share: 0.45 },
  { feature: "Quiz generator", share: 0.35 },
  { feature: "Report comments", share: 0.2 },
]
const aiMonthly = [9_800, 12_600, 14_100, 17_300, 19_200, 21_400]

/** Only Blue Ocean has AI credits so far (Enterprise). */
export const aiUsage: {
  slug: string
  month: string
  credits: number
  feature: string
}[] = months.flatMap(({ month }, i) =>
  aiFeatures.map((f) => ({
    slug: "blue-ocean",
    month,
    credits: Math.round(aiMonthly[i] * f.share),
    feature: f.feature,
  })),
)

/** Extras an institute can add to any plan (demo prices, PKR per month). */
export const addOns: {
  id: string
  name: string
  price: string
  note: string
}[] = [
  {
    id: "ai",
    name: "AI credits",
    price: "PKR 5,000 / 10,000 credits",
    note: "Lesson planner, quiz generator, report comments",
  },
  {
    id: "transport",
    name: "Transport",
    price: "PKR 8,000",
    note: "Routes, vehicles, stops and fees",
  },
  {
    id: "hostel",
    name: "Hostel",
    price: "PKR 8,000",
    note: "Rooms, beds and hostel fees",
  },
  {
    id: "inventory",
    name: "Inventory",
    price: "PKR 5,000",
    note: "Stock, issues and purchase orders",
  },
  {
    id: "storefront",
    name: "Storefront",
    price: "PKR 6,000",
    note: "Public course catalogue and online admission",
  },
  {
    id: "sms",
    name: "SMS / WhatsApp credits",
    price: "PKR 2,500 / 1,000 messages",
    note: "Absence, fee and exam notices",
  },
  {
    id: "storage",
    name: "Extra storage",
    price: "PKR 1,500 / 50 GB",
    note: "Recordings, documents and uploads",
  },
]

export const coupons: {
  code: string
  percentOff: number
  months: number
  uses: number
  maxUses: number
  active: boolean
}[] = [
  {
    code: "LAUNCH25",
    percentOff: 25,
    months: 3,
    uses: 4,
    maxUses: 20,
    active: true,
  },
  {
    code: "SCHOOLS10",
    percentOff: 10,
    months: 12,
    uses: 1,
    maxUses: 50,
    active: true,
  },
  {
    code: "EXPO2026",
    percentOff: 15,
    months: 6,
    uses: 12,
    maxUses: 12,
    active: false,
  },
]

export const backups: {
  slug: string
  last: string
  sizeGb: number
  status: "OK" | "Running" | "Failed"
}[] = [
  { slug: "blue-ocean", last: "2026-10-28 02:00", sizeGb: 18.4, status: "OK" },
  {
    slug: "green-valley",
    last: "2026-10-28 02:10",
    sizeGb: 61.2,
    status: "OK",
  },
  {
    slug: "apex-college",
    last: "2026-10-28 02:25",
    sizeGb: 43.0,
    status: "OK",
  },
  { slug: "skillup", last: "2026-10-28 02:31", sizeGb: 0.9, status: "OK" },
  { slug: "al-noor", last: "2026-10-27 02:00", sizeGb: 12.1, status: "Failed" },
]

export const providers: {
  id: string
  kind: "Email" | "SMS" | "WhatsApp" | "Payments" | "AI"
  name: string
  status: "Connected" | "Not connected" | "Degraded"
  note: string
}[] = [
  {
    id: "email",
    kind: "Email",
    name: "Transactional email",
    status: "Connected",
    note: "Invites, receipts, reminders · 99.9% delivered",
  },
  {
    id: "sms",
    kind: "SMS",
    name: "SMS gateway (PK)",
    status: "Degraded",
    note: "Delays on one network since 08:40",
  },
  {
    id: "whatsapp",
    kind: "WhatsApp",
    name: "WhatsApp Business",
    status: "Not connected",
    note: "Waiting for template approval",
  },
  {
    id: "jazzcash",
    kind: "Payments",
    name: "JazzCash / Easypaisa",
    status: "Connected",
    note: "Online fee payments for institutes",
  },
  {
    id: "cards",
    kind: "Payments",
    name: "Card payments",
    status: "Not connected",
    note: "Planned with the backend",
  },
  {
    id: "ai",
    kind: "AI",
    name: "AI model provider",
    status: "Connected",
    note: "Lesson planner, quiz generator, report comments",
  },
]

export const legalVersions: {
  doc: string
  version: string
  published: string
  accepted: string
}[] = [
  {
    doc: "Terms of service",
    version: "v2.1",
    published: "2026-09-01",
    accepted: "5 of 5 institutes",
  },
  {
    doc: "Privacy policy",
    version: "v1.4",
    published: "2026-09-01",
    accepted: "5 of 5 institutes",
  },
  {
    doc: "Data processing agreement",
    version: "v1.0",
    published: "2026-06-15",
    accepted: "4 of 5 institutes",
  },
]
