// The first-run setup of a new institute: the steps and how far it has got.
// Data-free: used by the setup wizard and the dashboard checklist.

export type SetupStepId =
  | "profile"
  | "structure"
  | "sessions"
  | "courses"
  | "fees"
  | "staff"
  | "students"
  | "branding"

export const setupSteps: {
  id: SetupStepId
  title: string
  description: string
  optional: boolean
  href: string
}[] = [
  {
    id: "profile",
    title: "Profile",
    description: "Name, address and contact details.",
    optional: false,
    href: "/admin/settings",
  },
  {
    id: "branding",
    title: "Branding",
    description: "Logo, wordmark and accent colour.",
    optional: false,
    href: "/admin/settings/branding",
  },
  {
    id: "structure",
    title: "Programmes",
    description: "The programmes you offer, e.g. HNC or HND.",
    optional: false,
    href: "/admin/courses",
  },
  {
    id: "sessions",
    title: "Intakes",
    description: "The first intake (e.g. September 2026).",
    optional: false,
    href: "/admin/batches",
  },
  {
    id: "courses",
    title: "Courses",
    description: "The courses and units you teach.",
    optional: false,
    href: "/admin/courses",
  },
  {
    id: "fees",
    title: "Fee plans",
    description: "Fees and instalments per course. Can be done later.",
    optional: true,
    href: "/admin/finance/fee-plans",
  },
  {
    id: "staff",
    title: "Invite staff",
    description: "Teachers, accounts and front desk.",
    optional: false,
    href: "/admin/staff",
  },
  {
    id: "students",
    title: "Add students",
    description: "Import from Excel or add one by one.",
    optional: false,
    href: "/admin/students/import",
  },
]

export function setupProgress(done: SetupStepId[]): {
  done: number
  total: number
  required: number
  requiredDone: number
  next?: SetupStepId
  complete: boolean
} {
  const isDone = (id: SetupStepId) => done.includes(id)
  const required = setupSteps.filter((s) => !s.optional)
  const requiredDone = required.filter((s) => isDone(s.id)).length
  return {
    done: setupSteps.filter((s) => isDone(s.id)).length,
    total: setupSteps.length,
    required: required.length,
    requiredDone,
    next: setupSteps.find((s) => !isDone(s.id))?.id,
    complete: requiredDone === required.length,
  }
}
