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

/** What an issued certificate looks like; kept with it when it is issued. */
export type CertificateDesign = Pick<
  CertificateTemplate,
  "name" | "heading" | "body" | "accent" | "signatories" | "showQr"
> & { credits?: number }

export const designOf = (
  t: CertificateTemplate,
  credits?: number,
): CertificateDesign => ({
  name: t.name,
  heading: t.heading,
  body: t.body,
  accent: t.accent,
  signatories: t.signatories,
  showQr: t.showQr,
  ...(credits ? { credits } : {}),
})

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

// ---------- Exams and results ----------

/** "Unit name", or "Unit name (resit)" for a later sitting. */
export const sittingName = (e: { unit: string; attempt: number }) =>
  e.attempt < 2
    ? e.unit
    : `${e.unit} (resit${e.attempt > 2 ? ` ${e.attempt - 1}` : ""})`

export type ExamType = "Written" | "Practical" | "Viva" | "Presentation"
export type ExamStatus =
  "Scheduled" | "Marking" | "Submitted" | "Approved" | "Cancelled"

export type ResultStatus =
  "Draft" | "Pending approval" | "Returned" | "Approved" | "Published"

/** One unit's result for a student (profile, portal, transcript). */
export type UnitResult = {
  courseId?: string
  course?: string
  /** 1 is the first sitting; more is a resit. */
  attempt?: number
  unit: string
  unitNo: number
  credits: number
  assessment: string
  coursework: number | null
  exam: number | null
  score: number
  grade: string
  passing: boolean
  status: ResultStatus
  published: boolean
}

/**
 * One result per course and unit: the best published one (a pass beats a
 * fail, then the higher score), else the latest still on its way.
 */
export function bestResults(results: UnitResult[]): UnitResult[] {
  const better = (a: UnitResult, b: UnitResult) =>
    Number(b.published) - Number(a.published) ||
    (a.published
      ? Number(b.passing) - Number(a.passing) || b.score - a.score
      : (b.attempt ?? 1) - (a.attempt ?? 1))
  const best = new Map<string, UnitResult>()
  for (const r of results) {
    const key = `${r.courseId ?? ""}:${r.unit}`
    const now = best.get(key)
    if (!now || better(now, r) > 0) best.set(key, r)
  }
  return [...best.values()]
}

/** Credit-weighted average of published unit scores. */
export function averageScore(results: UnitResult[]) {
  const pub = results.filter((r) => r.published)
  const credits = pub.reduce((n, r) => n + r.credits, 0)
  return credits
    ? Math.round(pub.reduce((n, r) => n + r.score * r.credits, 0) / credits)
    : null
}

export type Award = {
  complete: boolean
  passedUnits: number
  totalUnits: number
  creditsEarned: number
  average: number | null
  award: string | null
}

/** Overall award once every unit is passed: the band of the credit-weighted average. */
export function awardFor(
  results: UnitResult[],
  totalUnits: number,
  rules: GradeRule[] = gradeRules,
): Award {
  const published = results.filter((r) => r.published)
  const passed = published.filter((r) => r.passing)
  const complete = totalUnits > 0 && passed.length >= totalUnits
  const average = averageScore(published)
  return {
    complete,
    passedUnits: passed.length,
    totalUnits,
    creditsEarned: passed.reduce((n, r) => n + r.credits, 0),
    average,
    award: complete && average !== null ? gradeFor(average, rules).grade : null,
  }
}

export type ExternalExam = {
  id: string
  studentId?: string
  studentNo?: string
  candidate: string
  body: ExternalBody
  exam: string
  testDate?: string
  centre: string
  bookingRef?: string
  fee: number
  currency: "PKR" | "SAR" | "EUR"
  status: ExternalStatus
  result?: string
}

// ---------- Certificates ----------

/** Minimum attendance for a certificate. */
export const ATTENDANCE_MIN = 75

/** One eligibility check, e.g. fees "Cleared". */
export type Check = { ok: boolean; detail: string }

export type CertificateStatus = "Valid" | "Cancelled" | "Replaced"
