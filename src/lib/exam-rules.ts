// Pure exam and certificate rules, safe to import in client components
// (no sample data). The mock data module re-exports everything here.

export type GradeRule = { grade: string; min: number; passing: boolean }

/** Pearson BTEC / HN bands; editable on the grade rules page. */
export const gradeRules: GradeRule[] = [
  { grade: "Distinction", min: 80, passing: true },
  { grade: "Merit", min: 65, passing: true },
  { grade: "Pass", min: 50, passing: true },
  { grade: "Refer", min: 0, passing: false },
]

export function gradeFor(score: number, rules: GradeRule[] = gradeRules) {
  return (
    [...rules].sort((a, b) => b.min - a.min).find((r) => score >= r.min) ??
    rules.at(-1)!
  )
}

/** Pass mark of the band set (lowest passing minimum). */
export const passMark = (rules: GradeRule[] = gradeRules) =>
  Math.min(...rules.filter((r) => r.passing).map((r) => r.min))

export function finalScore(
  coursework: number,
  exam: number | null,
  weight: number,
) {
  return Math.round(
    coursework * (1 - weight / 100) + (exam ?? 0) * (weight / 100),
  )
}

export type ExternalBody = "IELTS" | "Cambridge" | "Goethe" | "PMI"
export type ExternalStatus =
  "Registered" | "Booked" | "Sat" | "Result received" | "Cancelled"

export const externalCatalogue: Record<ExternalBody, string[]> = {
  IELTS: ["IELTS Academic", "IELTS General Training", "IELTS UKVI"],
  Cambridge: ["B2 First (FCE)", "C1 Advanced (CAE)", "Linguaskill Business"],
  Goethe: [
    "Goethe-Zertifikat A2",
    "Goethe-Zertifikat B1",
    "Goethe-Zertifikat B2",
  ],
  PMI: ["CAPM", "PMP"],
}

export type TemplateAccent = "navy" | "ocean" | "gold"

export type CertificateTemplate = {
  id: string
  name: string
  heading: string
  body: string
  accent: TemplateAccent
  signatories: { name: string; role: string }[]
  showQr: boolean
  needResults: boolean
  needAttendance: boolean
  needFees: boolean
  active: boolean
}

export const templateVariables = [
  "student_name",
  "father_name",
  "student_id",
  "course",
  "programme",
  "award",
  "credits",
  "batch",
  "completion_date",
  "certificate_number",
]

/** Values for {{variables}} on a certificate. */
export function certificateValues(c: {
  studentName: string
  studentId: string
  fatherName?: string
  course: string
  programme?: string
  award?: string
  credits?: number
  batch?: string
  issued: string
  number: string
}): Record<string, string> {
  return {
    student_name: c.studentName,
    father_name: c.fatherName ?? "",
    student_id: c.studentId,
    course: c.course,
    programme: c.programme ?? c.course,
    award: c.award ?? "",
    credits: c.credits ? String(c.credits) : "",
    batch: c.batch ?? "",
    completion_date: c.issued,
    certificate_number: c.number,
  }
}

export const fillTemplate = (text: string, values: Record<string, string>) =>
  text.replace(
    /\{\{\s*(\w+)\s*\}\}/g,
    (_, k: string) => values[k] ?? `{{${k}}}`,
  )

/** QR link printed on a certificate, on the institute's own portal. */
export const verifyUrl = (portalUrl: string, number: string) =>
  `${portalUrl.replace(/\/$/, "")}/verify/${number}`
