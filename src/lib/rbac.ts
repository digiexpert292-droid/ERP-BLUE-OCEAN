// Role-based access from the system plan (section 2). Pure functions so the same
// rules run in the UI now and in API route handlers once the backend exists.

export const accessLevels = ["full", "view", "own", "none"] as const
export type AccessLevel = (typeof accessLevels)[number]

export const accessLevelLabels: Record<AccessLevel, string> = {
  full: "Full",
  view: "View",
  own: "Own",
  none: "No access",
}

export const modules = [
  { key: "users", label: "Users & roles" },
  { key: "students", label: "Students & enrolment" },
  { key: "courses", label: "Courses & batches" },
  { key: "timetable", label: "Timetable & class times" },
  { key: "attendance", label: "Attendance" },
  { key: "lessons", label: "Lessons & materials" },
  { key: "assessments", label: "Assignments & quizzes" },
  { key: "exams", label: "Exams & results" },
  { key: "events", label: "Events & calendar" },
  { key: "announcements", label: "Announcements" },
  { key: "fees", label: "Fees & payments" },
  { key: "expenses", label: "Expenses & payroll" },
  { key: "certificates", label: "Certificates" },
  { key: "staff", label: "Staff & HR" },
  { key: "reports", label: "Reports & dashboard" },
  { key: "health", label: "Health records" },
  { key: "settings", label: "Settings & audit log" },
] as const
export type ModuleKey = (typeof modules)[number]["key"]

export const roles = [
  {
    key: "super_admin",
    label: "Super Admin",
    person: "Owner",
    description:
      "Everything, including roles, permissions, finance, settings and deleting records.",
  },
  {
    key: "admin",
    label: "Admin",
    person: "Office manager",
    description:
      "All daily operations; cannot change Super Admin or system settings.",
  },
  {
    key: "coordinator",
    label: "Academic Coordinator",
    person: "Head of academics",
    description:
      "Courses, batches, timetable, trainer assignment, exams, results, certificates.",
  },
  {
    key: "accounts",
    label: "Accounts Officer",
    person: "Finance team",
    description:
      "Fee plans, invoices, payments, receipts, expenses, payroll, finance reports. No marks.",
  },
  {
    key: "front_desk",
    label: "Front Desk",
    person: "Reception / student services",
    description:
      "Student records, documents, enrolment, ID cards, support tickets. No finance edits.",
  },
  {
    key: "hr",
    label: "HR Officer",
    person: "HR",
    description:
      "Staff records, contracts, leave, staff attendance, payroll inputs.",
  },
  {
    key: "trainer",
    label: "Trainer",
    person: "Teacher",
    description:
      "Only the batches assigned to them, plus the switches the admin turns on.",
  },
  {
    key: "student",
    label: "Student",
    person: "Learner",
    description: "Only their own records.",
  },
  {
    key: "parent",
    label: "Parent",
    person: "Guardian",
    description: "View-only access to their linked child.",
  },
] as const
export type RoleKey = (typeof roles)[number]["key"]

export type PermissionMatrix = Record<RoleKey, Record<ModuleKey, AccessLevel>>

type Row = Partial<Record<RoleKey, AccessLevel>>

// Default matrix from the plan. Missing cells mean "none"; Super Admin is always full.
const defaults: Record<ModuleKey, Row> = {
  users: { admin: "full" },
  students: {
    admin: "full",
    coordinator: "full",
    accounts: "view",
    front_desk: "full",
    trainer: "own",
    student: "own",
    parent: "own",
  },
  courses: {
    admin: "full",
    coordinator: "full",
    accounts: "view",
    front_desk: "view",
    trainer: "own",
    student: "own",
    parent: "own",
  },
  timetable: {
    admin: "full",
    coordinator: "full",
    front_desk: "view",
    trainer: "own",
    student: "own",
    parent: "own",
  },
  attendance: {
    admin: "full",
    coordinator: "full",
    front_desk: "view",
    trainer: "own",
    student: "own",
    parent: "own",
  },
  lessons: {
    admin: "full",
    coordinator: "full",
    trainer: "own",
    student: "own",
  },
  assessments: {
    admin: "full",
    coordinator: "full",
    trainer: "own",
    student: "own",
  },
  exams: {
    admin: "full",
    coordinator: "full",
    front_desk: "view",
    trainer: "own",
    student: "own",
    parent: "own",
  },
  events: {
    admin: "full",
    coordinator: "full",
    accounts: "view",
    front_desk: "full",
    hr: "view",
    trainer: "view",
    student: "view",
    parent: "view",
  },
  announcements: {
    admin: "full",
    coordinator: "full",
    accounts: "full",
    front_desk: "full",
    hr: "full",
    trainer: "own",
    student: "view",
    parent: "view",
  },
  fees: {
    admin: "full",
    accounts: "full",
    front_desk: "view",
    student: "own",
    parent: "own",
  },
  expenses: { admin: "full", accounts: "full", hr: "view" },
  certificates: {
    admin: "full",
    coordinator: "full",
    front_desk: "view",
    student: "own",
    parent: "own",
  },
  staff: { admin: "full", hr: "full" },
  reports: {
    admin: "full",
    coordinator: "full",
    accounts: "full",
    front_desk: "view",
    hr: "view",
    trainer: "own",
  },
  // Medical details: admins only until a role (e.g. a nurse) is given access.
  health: { admin: "full" },
  settings: { admin: "full" },
}

export function defaultMatrix(): PermissionMatrix {
  return Object.fromEntries(
    roles.map((r) => [
      r.key,
      Object.fromEntries(
        modules.map((m) => [
          m.key,
          r.key === "super_admin" ? "full" : (defaults[m.key][r.key] ?? "none"),
        ]),
      ),
    ]),
  ) as PermissionMatrix
}

// Per-trainer switches (plan section 2). All apply only to the trainer's own batches.
export const trainerPermissions = [
  {
    key: "attendance.take",
    label: "Take attendance",
    hint: "Most trainers: on. A guest speaker: off.",
    default: true,
  },
  {
    key: "attendance.edit_late",
    label: "Edit attendance after 24 hours",
    hint: "Usually off; coordinator only.",
    default: false,
  },
  {
    key: "lessons.manage",
    label: "Add lessons and upload materials",
    hint: "On for course owners; off for substitute teachers.",
    default: true,
  },
  {
    key: "assignments.create",
    label: "Create assignments",
    hint: "On / off per trainer.",
    default: true,
  },
  {
    key: "quizzes.publish",
    label: "Create and publish quizzes",
    hint: "Quizzes can also need coordinator approval.",
    default: true,
  },
  {
    key: "marks.edit",
    label: "Enter and edit marks",
    hint: "On for the main trainer of the batch.",
    default: true,
  },
  {
    key: "results.publish",
    label: "Publish results to students",
    hint: "Usually off; coordinator publishes after checking.",
    default: false,
  },
  {
    key: "classes.schedule",
    label: "Schedule or reschedule classes",
    hint: "Off by default; on for senior trainers.",
    default: false,
  },
  {
    key: "announcements.post",
    label: "Post announcements to their batches",
    hint: "On / off.",
    default: true,
  },
  {
    key: "messages.send",
    label: "Message students and parents",
    hint: "On / off.",
    default: true,
  },
  {
    key: "students.contacts",
    label: "See student contact details",
    hint: "Off by default (privacy).",
    default: false,
  },
  {
    key: "students.fees",
    label: "See student fee status",
    hint: "Off by default.",
    default: false,
  },
  {
    key: "reports.download",
    label: "Download reports for their batches",
    hint: "On / off.",
    default: true,
  },
] as const
export type TrainerPermissionKey = (typeof trainerPermissions)[number]["key"]

export function defaultTrainerSwitches(): Record<
  TrainerPermissionKey,
  boolean
> {
  return Object.fromEntries(
    trainerPermissions.map((p) => [p.key, p.default]),
  ) as Record<TrainerPermissionKey, boolean>
}

export type AccessUser = {
  id: string
  role: RoleKey
  /** Per-person module overrides on top of the role default. */
  overrides?: Partial<Record<ModuleKey, AccessLevel>>
  /** Trainer switches; only used when role is "trainer". */
  switches?: Partial<Record<TrainerPermissionKey, boolean>>
  /** Batch ids a trainer is assigned to (their "own" scope). */
  batchIds?: string[]
}

export function effectiveLevel(
  user: AccessUser,
  module: ModuleKey,
  matrix: PermissionMatrix = defaultMatrix(),
): AccessLevel {
  return user.overrides?.[module] ?? matrix[user.role][module]
}

type CanOptions = {
  matrix?: PermissionMatrix
  /** Owner of the record (student id, trainer's batch id…) for "own" access. */
  ownerId?: string
}

/**
 * Whether `user` may view or edit `module`.
 * "own" grants view/edit only on records the user owns (their id or an assigned batch).
 */
export function can(
  user: AccessUser,
  action: "view" | "edit",
  module: ModuleKey,
  { matrix, ownerId }: CanOptions = {},
): boolean {
  const level = effectiveLevel(user, module, matrix)
  if (level === "none") return false
  if (level === "full") return true
  if (level === "view") return action === "view"
  // "own": without an owner to check, allow reaching the screen (it lists only own records).
  if (ownerId === undefined) return true
  return ownerId === user.id || (user.batchIds?.includes(ownerId) ?? false)
}

/**
 * Whether a granted level covers what an action needs. "own" counts as view:
 * the screen lists only the viewer's own records.
 */
export function levelAllows(
  granted: AccessLevel,
  needed: "view" | "full",
): boolean {
  if (granted === "full") return true
  if (needed === "full") return false
  return granted === "view" || granted === "own"
}

/** Trainer switch check; non-trainers fall back to their module access. */
export function hasSwitch(
  user: AccessUser,
  key: TrainerPermissionKey,
): boolean {
  if (user.role !== "trainer")
    return user.role === "super_admin" || user.role === "admin"
  return (
    user.switches?.[key] ??
    trainerPermissions.find((p) => p.key === key)!.default
  )
}

/** Which portal a role signs in to. */
export function portalForRole(
  role: RoleKey,
): "admin" | "trainer" | "student" | "parent" {
  if (role === "trainer") return "trainer"
  if (role === "student") return "student"
  if (role === "parent") return "parent"
  return "admin"
}

export const isRoleKey = (key: string): key is RoleKey =>
  roles.some((r) => r.key === key)

/**
 * Built-in staff roles a custom role can be based on. The base decides the
 * portal and built-in rules (e.g. who sees every campus); the custom role's
 * own permission rows decide what each module allows.
 */
export const customRoleBases = [
  "admin",
  "coordinator",
  "accounts",
  "front_desk",
  "hr",
] as const satisfies readonly RoleKey[]
export type CustomRoleBase = (typeof customRoleBases)[number]

/** The built-in role a role row works as: itself, or a custom role's base. */
export function actingRole(row: {
  key: string
  base: string | null
}): RoleKey | null {
  if (isRoleKey(row.key)) return row.key
  return customRoleBases.find((b) => b === row.base) ?? null
}

export const isStaffRole = (role: RoleKey | PlatformRole) =>
  isPlatformRole(role) || portalForRole(role) === "admin" || role === "trainer"

// ---------- Platform (product owner) roles ----------
// Separate from institute roles: they sign in to /platform and never appear in an
// institute's role matrix.

export type PlatformRole =
  "platform_owner" | "platform_support" | "platform_billing"

export const platformRoles: {
  key: PlatformRole
  label: string
  description: string
}[] = [
  {
    key: "platform_owner",
    label: "Platform Owner",
    description: "Everything: institutes, plans, billing, team and system.",
  },
  {
    key: "platform_support",
    label: "Support",
    description:
      "Institutes (read), support tickets, announcements, sign-in-as.",
  },
  {
    key: "platform_billing",
    label: "Billing",
    description: "Plans, subscriptions, invoices and payments.",
  },
]

export const isPlatformRole = (role: string): role is PlatformRole =>
  platformRoles.some((r) => r.key === role)
