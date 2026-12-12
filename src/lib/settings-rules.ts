import type {
  AccessLevel,
  ModuleKey,
  PermissionMatrix,
  RoleKey,
} from "@/lib/rbac"
import type { InstituteType, TenantBranding } from "@/lib/tenancy"
import type { TermKey, Terms } from "@/lib/terms"

// Rules behind the institute settings pages: renamed terms, academic levels,
// custom fields, ID formats and custom roles. Data-free.

/** The institute's own words over the product defaults; blank keeps the default. */
export function withTermOverrides(
  base: Terms,
  overrides: Partial<Record<TermKey, string>>,
): Terms {
  const out = { ...base }
  for (const [key, value] of Object.entries(overrides) as [TermKey, string][]) {
    const v = value?.trim()
    if (v) out[key] = v
  }
  return out
}

export type StructureLevel = { key: string; label: string }

const level = (label: string): StructureLevel => ({
  key: fieldKey(label),
  label,
})

const templates: Record<InstituteType, string[]> = {
  academy: ["Programme", "Course", "Intake", "Batch", "Session"],
  school: ["Academic session", "Term", "Class", "Section", "Subject", "Period"],
  college: [
    "Session",
    "Department",
    "Programme",
    "Semester",
    "Course",
    "Section",
  ],
  coaching: ["Programme", "Course", "Batch", "Session"],
  corporate: ["Programme", "Course", "Cohort", "Session"],
}

/** Starting academic structure for each kind of institute, top level first. */
export function structureTemplate(type: InstituteType): StructureLevel[] {
  return templates[type].map(level)
}

export type CustomFieldEntity = "student" | "staff" | "course"
export type CustomFieldType = "text" | "number" | "date" | "select" | "checkbox"
export type CustomField = {
  id: string
  entity: CustomFieldEntity
  label: string
  key: string
  type: CustomFieldType
  options?: string[]
  required: boolean
  showOnProfile: boolean
}

export const customFieldEntityLabel: Record<CustomFieldEntity, string> = {
  student: "Student",
  staff: "Staff",
  course: "Course",
}

export function fieldKey(label: string): string {
  return label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
}

const reserved = ["name", "email", "phone", "id", "status"]

/** Why a new or edited custom field cannot be saved, or null when it can. */
export function customFieldError(
  field: Omit<CustomField, "id" | "key">,
  existing: CustomField[],
): string | null {
  const label = field.label.trim()
  if (label.length < 2) return "Give the field a name"
  const key = fieldKey(label)
  if (reserved.includes(key)) return `${label} is a built-in field`
  if (existing.some((f) => f.entity === field.entity && f.key === key))
    return `${customFieldEntityLabel[field.entity]} already has a field called ${label}`
  if (
    field.type === "select" &&
    (field.options ?? []).filter((o) => o.trim()).length < 2
  )
    return "Add at least 2 options"
  return null
}

export const idTokens = ["PREFIX", "YYYY", "YY", "CAMPUS", "SEQ"] as const

/** Why an ID pattern cannot be used, or null when it can. */
export function idFormatError(pattern: string): string | null {
  const parts = [...pattern.matchAll(/\{([^}]*)\}/g)].map((m) => m[1])
  const unknown = parts.find(
    (p) => !(idTokens as readonly string[]).includes(p),
  )
  if (unknown !== undefined) return `Unknown part {${unknown}}`
  if (!parts.includes("SEQ")) return "Add {SEQ} so every ID is unique"
  return null
}

export function formatId(
  pattern: string,
  v: {
    prefix: string
    year: number
    campus: string
    seq: number
    pad?: number
  },
): string {
  return pattern
    .replaceAll("{PREFIX}", v.prefix)
    .replaceAll("{YYYY}", String(v.year))
    .replaceAll("{YY}", String(v.year).slice(-2))
    .replaceAll("{CAMPUS}", v.campus)
    .replaceAll("{SEQ}", String(v.seq).padStart(v.pad ?? 1, "0"))
}

export type CustomRole = {
  key: string
  label: string
  base: RoleKey
  permissions: Record<ModuleKey, AccessLevel>
}

/** A new role that starts with a built-in role's permissions. */
export function customRoleFrom(
  base: RoleKey,
  name: string,
  matrix: PermissionMatrix,
): CustomRole {
  return {
    key: `custom_${fieldKey(name)}`,
    label: name.trim(),
    base,
    permissions: { ...matrix[base] },
  }
}

/** The fixed accent palette institutes pick from (the design itself stays). */
export const brandAccents: { id: TenantBranding["accent"]; swatch: string }[] =
  [
    { id: "navy", swatch: "bg-navy-700" },
    { id: "ocean", swatch: "bg-ocean-500" },
    { id: "teal", swatch: "bg-teal-500" },
    { id: "emerald", swatch: "bg-emerald-500" },
    { id: "violet", swatch: "bg-violet-500" },
  ]

/** Why a role name cannot be used, or null. Names are compared as keys. */
export function roleNameError(name: string, taken: string[]): string | null {
  if (name.trim().length < 3) return "Give the role a name"
  const key = fieldKey(name)
  if (taken.some((t) => fieldKey(t) === key))
    return `A role called ${name.trim()} already exists`
  return null
}
