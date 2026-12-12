import { daysBetween } from "@/lib/finance-rules"

// Pure health rules: alerts, parent alerts, vaccination status and BMI.
// Safe to import in client components (no sample data).

export type MedicalProfile = {
  studentId: string
  bloodGroup?: string
  allergies: string[]
  conditions: { name: string; serious: boolean }[]
  medicines: string[]
  emergency: { name: string; relation: string; phone: string }[]
}

/** The badge text staff see for a student, or null when nothing needs flagging. */
export function healthAlert(p: MedicalProfile | undefined): string | null {
  if (!p) return null
  const parts = [
    ...(p.allergies.length ? [`Allergy: ${p.allergies.join(", ")}`] : []),
    ...p.conditions.filter((c) => c.serious).map((c) => c.name),
  ]
  return parts.length ? parts.join(" · ") : null
}

export type VisitOutcome =
  "Back to class" | "Rested" | "Sent home" | "Referred to hospital"

export const visitOutcomes: VisitOutcome[] = [
  "Back to class",
  "Rested",
  "Sent home",
  "Referred to hospital",
]

/** Parents hear about a visit when their child leaves school because of it. */
export function visitNeedsParentAlert(outcome: VisitOutcome): boolean {
  return outcome === "Sent home" || outcome === "Referred to hospital"
}

export type Vaccination = {
  studentId: string
  vaccine: string
  dose: number
  dueOn: string
  givenOn?: string
}

export type VaccinationStatus = "Given" | "Due" | "Overdue" | "Upcoming"

/** Days ahead that a vaccination counts as due. */
export const vaccinationDueWindow = 30

export function vaccinationStatus(
  v: Vaccination,
  today: string,
): VaccinationStatus {
  if (v.givenOn) return "Given"
  const daysLeft = daysBetween(today, v.dueOn)
  if (daysLeft < 0) return "Overdue"
  return daysLeft <= vaccinationDueWindow ? "Due" : "Upcoming"
}

export type BmiBand = "Under" | "Healthy" | "Over" | "Obese"

/** Body mass index to one decimal, with the adult WHO band. */
export function bmiBand(
  heightCm: number,
  weightKg: number,
): { bmi: number; band: BmiBand } {
  // Whole-number arithmetic first so 31.25 rounds up, not to 31.2.
  const bmi = Math.round((weightKg * 100_000) / (heightCm * heightCm)) / 10
  const band: BmiBand =
    bmi < 18.5 ? "Under" : bmi < 25 ? "Healthy" : bmi < 30 ? "Over" : "Obese"
  return { bmi, band }
}

/** Why an infirmary visit can't be logged, or null when it can. */
export function visitError(v: {
  studentId: string
  complaint: string
  treatment: string
}): string | null {
  if (!v.studentId) return "Choose the student."
  if (!v.complaint.trim()) return "Enter the complaint."
  if (!v.treatment.trim()) return "Enter the treatment given."
  return null
}
