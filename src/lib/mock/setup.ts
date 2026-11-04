import type { ModuleId, PlanId } from "@/lib/modules"
import { defaultMatrix } from "@/lib/rbac"
import {
  customRoleFrom,
  type CustomField,
  type CustomRole,
} from "@/lib/settings-rules"
import { setupSteps, type SetupStepId } from "@/lib/setup-rules"
import type { TermKey } from "@/lib/terms"

// Sample setup and settings per institute: how far setup got, renamed terms,
// custom fields and roles, integrations and ID formats.

const allSteps = setupSteps.map((s) => s.id)

const setupDone: Record<string, SetupStepId[]> = {
  skillup: ["profile", "branding", "structure"],
}

export function setupDoneFor(slug: string): SetupStepId[] {
  return setupDone[slug] ?? allSteps
}

const termOverrides: Record<string, Partial<Record<TermKey, string>>> = {
  "green-valley": { batch: "Section" },
}

export function termOverridesFor(
  slug: string,
): Partial<Record<TermKey, string>> {
  return termOverrides[slug] ?? {}
}

const bloodGroups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]

const customFields: Record<string, CustomField[]> = {
  "blue-ocean": [
    {
      id: "cf-bo-1",
      entity: "student",
      label: "Blood group",
      key: "blood_group",
      type: "select",
      options: bloodGroups,
      required: false,
      showOnProfile: true,
    },
    {
      id: "cf-bo-2",
      entity: "student",
      label: "Previous school",
      key: "previous_school",
      type: "text",
      required: false,
      showOnProfile: true,
    },
    {
      id: "cf-bo-3",
      entity: "staff",
      label: "Emergency contact",
      key: "emergency_contact",
      type: "text",
      required: true,
      showOnProfile: true,
    },
  ],
  "green-valley": [
    {
      id: "cf-gv-1",
      entity: "student",
      label: "House",
      key: "house",
      type: "select",
      options: ["Red", "Blue", "Green", "Yellow"],
      required: true,
      showOnProfile: true,
    },
    {
      id: "cf-gv-2",
      entity: "student",
      label: "Transport route",
      key: "transport_route",
      type: "text",
      required: false,
      showOnProfile: true,
    },
  ],
}

export function customFieldsFor(slug: string): CustomField[] {
  return customFields[slug] ?? []
}

const schools = [
  "Beaconhouse School, Gujranwala",
  "The City School, Lahore",
  "Govt. Islamia College, Gujranwala",
  "Lahore Grammar School",
  "Punjab College, Gujranwala",
  "Allied School, Sialkot",
]

/** Blue Ocean's first six sample students have values; others have none yet. */
const boValues: Record<string, Record<string, string>> = Object.fromEntries(
  schools.map((school, i) => [
    `BO-${2431 - i}`,
    { blood_group: bloodGroups[(i * 3) % 8], previous_school: school },
  ]),
)

export function customFieldValues(
  slug: string,
  recordId: string,
): Record<string, string> {
  return slug === "blue-ocean" ? (boValues[recordId] ?? {}) : {}
}

export function customRolesFor(slug: string): CustomRole[] {
  const matrix = defaultMatrix()
  if (slug === "blue-ocean")
    return [customRoleFrom("accounts", "Fee Clerk", matrix)]
  if (slug === "green-valley")
    return [customRoleFrom("coordinator", "Class Teacher", matrix)]
  return []
}

export type Integration = {
  id: string
  name: string
  category:
    | "Online classes"
    | "Payments"
    | "Messaging"
    | "Calendar & email"
    | "Developers"
  description: string
  module?: ModuleId
  plans?: PlanId[]
  status: "Connected" | "Not connected" | "Needs attention"
}

const catalogue: Omit<Integration, "status">[] = [
  {
    id: "zoom",
    name: "Zoom",
    category: "Online classes",
    description: "Create class meetings and pull attendance from Zoom.",
    module: "lms",
  },
  {
    id: "google-meet",
    name: "Google Meet",
    category: "Online classes",
    description: "Meet links on every online class.",
    module: "lms",
  },
  {
    id: "teams",
    name: "Microsoft Teams",
    category: "Online classes",
    description: "Teams meetings for online classes.",
    module: "lms",
  },
  {
    id: "jazzcash",
    name: "JazzCash",
    category: "Payments",
    description: "Parents and students pay fees from their JazzCash wallet.",
    module: "fees",
  },
  {
    id: "easypaisa",
    name: "Easypaisa",
    category: "Payments",
    description: "Fee payments through Easypaisa.",
    module: "fees",
  },
  {
    id: "bank",
    name: "Bank transfer / 1Link",
    category: "Payments",
    description: "Match bank deposits and 1Link payments to challans.",
    module: "fees",
  },
  {
    id: "stripe",
    name: "Stripe",
    category: "Payments",
    description: "Card payments for international students.",
    module: "fees",
  },
  {
    id: "sms",
    name: "SMS gateway",
    category: "Messaging",
    description: "Absence, fee and exam notices by SMS.",
  },
  {
    id: "whatsapp",
    name: "WhatsApp Business",
    category: "Messaging",
    description: "Send notices and receipts on WhatsApp.",
  },
  {
    id: "smtp",
    name: "Email (SMTP)",
    category: "Calendar & email",
    description: "Send emails from your own domain.",
  },
  {
    id: "google-calendar",
    name: "Google Calendar",
    category: "Calendar & email",
    description: "Timetables and events in staff calendars.",
  },
  {
    id: "m365",
    name: "Microsoft 365",
    category: "Calendar & email",
    description: "Sign in with Microsoft and sync calendars.",
  },
  {
    id: "api",
    name: "API keys & webhooks",
    category: "Developers",
    description: "Connect your own systems to students, fees and results.",
    plans: ["enterprise"],
  },
]

const connected: Record<string, string[]> = {
  "blue-ocean": ["zoom", "smtp", "bank"],
  "green-valley": ["jazzcash", "sms"],
}
const attention: Record<string, string[]> = {
  "green-valley": ["whatsapp"],
}

export function integrationsFor(slug: string): Integration[] {
  return catalogue.map((i) => ({
    ...i,
    status: connected[slug]?.includes(i.id)
      ? "Connected"
      : attention[slug]?.includes(i.id)
        ? "Needs attention"
        : "Not connected",
  }))
}

export type IdFormatKind =
  "student" | "staff" | "receipt" | "invoice" | "certificate"

export function idFormatsFor(slug: string): {
  kind: IdFormatKind
  pattern: string
  padding: number
  nextSeq: number
}[] {
  // Blue Ocean keeps today's numbers (BO-2432, RCP-…, INV-…).
  const bo = slug === "blue-ocean"
  return [
    {
      kind: "student",
      pattern: "{PREFIX}{SEQ}",
      padding: 4,
      nextSeq: bo ? 2432 : 1,
    },
    { kind: "staff", pattern: "STF-{SEQ}", padding: 3, nextSeq: bo ? 39 : 1 },
    {
      kind: "receipt",
      pattern: "RCP-{YY}-{SEQ}",
      padding: 5,
      nextSeq: bo ? 1186 : 1,
    },
    {
      kind: "invoice",
      pattern: "INV-{YYYY}-{SEQ}",
      padding: 4,
      nextSeq: bo ? 642 : 1,
    },
    {
      kind: "certificate",
      pattern: "{PREFIX}CERT-{YY}-{SEQ}",
      padding: 4,
      nextSeq: bo ? 211 : 1,
    },
  ]
}
