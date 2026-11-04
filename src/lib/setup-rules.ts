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
    title: "Academic structure",
    description: "How classes, sections or batches are organised.",
    optional: false,
    href: "/admin/settings/structure",
  },
  {
    id: "sessions",
    title: "Sessions",
    description: "The first session, term or intake.",
    optional: false,
    href: "/admin/settings/academic-year",
  },
  {
    id: "courses",
    title: "Classes & courses",
    description: "What the institute teaches.",
    optional: false,
    href: "/admin/courses",
  },
  {
    id: "fees",
    title: "Fee structure",
    description: "Base fee and due day. Can be done later.",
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
