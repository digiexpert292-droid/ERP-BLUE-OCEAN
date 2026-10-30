// Product modules an institute can buy, and the plans that bundle them.
// Data-free: safe to import in client components.

export type ModuleId =
  | "core"
  | "lms"
  | "assessments"
  | "attendance"
  | "timetable"
  | "communication"
  | "events"
  | "fees"
  | "fee-challans"
  | "accounting"
  | "exams"
  | "certificates"
  | "hr"
  | "payroll"
  | "reports"
  | "admissions"
  | "parent-portal"
  | "library"
  | "transport"
  | "hostel"
  | "inventory"
  | "frontoffice"
  | "health"
  | "behaviour"
  | "storefront"
  | "ai"

export type PlanId = "starter" | "growth" | "pro" | "enterprise"

export type ModuleCategory =
  | "Core"
  | "Learning"
  | "Academics"
  | "Finance"
  | "People & HR"
  | "Operations"
  | "Insights"
  | "AI"

export type ModuleDef = {
  id: ModuleId
  name: string
  category: ModuleCategory
  description: string
  dependsOn: ModuleId[]
  /** Portal-relative path prefixes the module owns (pages, menus, links). */
  paths: string[]
  status: "stable" | "beta" | "planned"
}

const m = (
  id: ModuleId,
  name: string,
  category: ModuleCategory,
  description: string,
  paths: string[] = [],
  dependsOn: ModuleId[] = [],
  status: ModuleDef["status"] = "stable",
): ModuleDef => ({ id, name, category, description, dependsOn, paths, status })

export const moduleDefs: ModuleDef[] = [
  m(
    "core",
    "Core",
    "Core",
    "People, academics, settings, notifications and dashboards.",
  ),
  m(
    "lms",
    "Learning (LMS)",
    "Learning",
    "Courses, lessons, materials and progress.",
    ["/admin/lessons", "/trainer/lessons", "/student/courses"],
  ),
  m(
    "assessments",
    "Assignments & quizzes",
    "Learning",
    "Assignments, submissions, question bank, quizzes and marks.",
    [
      "/admin/assignments",
      "/admin/quizzes",
      "/trainer/assignments",
      "/trainer/quizzes",
      "/trainer/marks",
      "/student/assignments",
      "/student/quizzes",
    ],
    ["lms"],
  ),
  m(
    "attendance",
    "Attendance",
    "Academics",
    "Class attendance, low-attendance alerts.",
    ["/admin/attendance"],
  ),
  m(
    "timetable",
    "Timetable",
    "Academics",
    "Weekly timetable with clash checks.",
    ["/admin/timetable", "/trainer/timetable", "/student/timetable"],
  ),
  m(
    "events",
    "Calendar & events",
    "Academics",
    "Shared calendar, events, RSVP and holidays.",
    ["/admin/events", "/admin/calendar", "/admin/holidays", "/student/events"],
  ),
  m(
    "communication",
    "Communication",
    "Core",
    "Announcements, messages, support tickets and notification rules.",
    [
      "/admin/announcements",
      "/admin/messages",
      "/admin/tickets",
      "/admin/notifications",
      "/trainer/announcements",
    ],
  ),
  m(
    "fees",
    "Fees",
    "Finance",
    "Fee plans, invoices, payments, receipts, dues, discounts and refunds.",
    [
      "/admin/finance",
      "/admin/finance/fee-plans",
      "/admin/finance/invoices",
      "/admin/finance/payments",
      "/admin/finance/dues",
      "/admin/finance/discounts",
      "/admin/finance/refunds",
      "/student/fees",
    ],
  ),
  m(
    "fee-challans",
    "Fee challans",
    "Finance",
    "Printable bank challans and bank reconciliation.",
    [],
    ["fees"],
    "planned",
  ),
  m(
    "accounting",
    "Accounting & expenses",
    "Finance",
    "Expenses, ledgers and financial statements.",
    ["/admin/finance/expenses", "/admin/reports/finance"],
  ),
  m(
    "exams",
    "Exams & results",
    "Academics",
    "Exam schedule, marks, results, transcripts and grade rules.",
    ["/admin/exams", "/student/results"],
  ),
  m(
    "certificates",
    "Certificates",
    "Academics",
    "Certificate designer, issue, register and QR verification.",
    ["/admin/certificates", "/student/certificates"],
  ),
  m("hr", "HR", "People & HR", "Staff attendance, leave and contracts.", [
    "/admin/hr",
  ]),
  m(
    "payroll",
    "Payroll",
    "People & HR",
    "Monthly payroll and payslips.",
    ["/admin/finance/payroll", "/trainer/leave-pay"],
    ["hr"],
  ),
  m(
    "reports",
    "Reports & exports",
    "Insights",
    "Academic, attendance, trainer reports and Excel export.",
    ["/admin/reports"],
  ),
  m(
    "admissions",
    "Admissions CRM",
    "Academics",
    "Enquiries, applications, tests and offers.",
    [],
    [],
    "planned",
  ),
  m(
    "parent-portal",
    "Parent portal",
    "Core",
    "Parents see attendance, homework, results and fees.",
    [],
    [],
    "planned",
  ),
  m(
    "library",
    "Library",
    "Operations",
    "Catalogue, issue and return, fines.",
    [],
    [],
    "planned",
  ),
  m(
    "transport",
    "Transport",
    "Operations",
    "Routes, vehicles and student allocation.",
    [],
    [],
    "planned",
  ),
  m(
    "hostel",
    "Hostel",
    "Operations",
    "Rooms, allocation and mess.",
    [],
    [],
    "planned",
  ),
  m(
    "inventory",
    "Inventory & assets",
    "Operations",
    "Stock, purchase orders and asset register.",
    [],
    [],
    "planned",
  ),
  m(
    "frontoffice",
    "Front office",
    "Operations",
    "Visitors, calls, postal and gate passes.",
    [],
    [],
    "planned",
  ),
  m(
    "health",
    "Health",
    "Operations",
    "Medical records and infirmary visits.",
    [],
    [],
    "planned",
  ),
  m(
    "behaviour",
    "Behaviour",
    "Academics",
    "Incidents, merits and counselling.",
    [],
    [],
    "planned",
  ),
  m(
    "storefront",
    "Course storefront",
    "Learning",
    "Sell courses online with a public catalogue.",
    [],
    ["lms", "fees"],
    "planned",
  ),
  m(
    "ai",
    "AI assistant",
    "AI",
    "AI tutor, lesson and quiz generation, insights.",
    [],
    [],
    "planned",
  ),
]

const starterModules: ModuleId[] = [
  "core",
  "lms",
  "assessments",
  "attendance",
  "timetable",
  "communication",
  "events",
]
const growthModules: ModuleId[] = [
  ...starterModules,
  "fees",
  "exams",
  "parent-portal",
  "admissions",
]
const proModules: ModuleId[] = [
  ...growthModules,
  "accounting",
  "hr",
  "payroll",
  "certificates",
  "reports",
  "library",
]

/** Demo prices in PKR per active student per month, with a monthly minimum. */
export const plans: {
  id: PlanId
  name: string
  modules: ModuleId[]
  pricePerStudent: number
  minimum: number
}[] = [
  {
    id: "starter",
    name: "Starter",
    modules: starterModules,
    pricePerStudent: 150,
    minimum: 15_000,
  },
  {
    id: "growth",
    name: "Growth",
    modules: growthModules,
    pricePerStudent: 250,
    minimum: 30_000,
  },
  {
    id: "pro",
    name: "Pro",
    modules: proModules,
    pricePerStudent: 350,
    minimum: 60_000,
  },
  {
    id: "enterprise",
    name: "Enterprise",
    modules: moduleDefs.map((d) => d.id),
    pricePerStudent: 450,
    minimum: 120_000,
  },
]

const defById = new Map(moduleDefs.map((d) => [d.id, d]))

/** Modules that are really on: core always, and only modules whose dependencies are on too. */
export function enabledModules(selected: ModuleId[]): Set<ModuleId> {
  const on = new Set<ModuleId>(["core", ...selected])
  let changed = true
  while (changed) {
    changed = false
    for (const id of on) {
      if (!(defById.get(id)?.dependsOn ?? []).every((d) => on.has(d))) {
        on.delete(id)
        changed = true
      }
    }
  }
  return on
}

export function hasModule(tenant: { modules: ModuleId[] }, id: ModuleId) {
  return enabledModules(tenant.modules).has(id)
}

const ownedPaths = moduleDefs
  .flatMap((d) => d.paths.map((p) => ({ p, id: d.id })))
  .sort((a, b) => b.p.length - a.p.length)

/** Module that owns a portal path (longest prefix wins), or null for core screens. */
export function moduleForPath(pathname: string): ModuleId | null {
  return (
    ownedPaths.find(({ p }) => pathname === p || pathname.startsWith(`${p}/`))
      ?.id ?? null
  )
}
