// Where a student is in the admission workflow, from their record and their
// enrolments: Not enrolled → Awaiting payment → Active, or a status the
// office set by hand (On hold, Completed, Withdrawn). Data-free.

export const studentStages = [
  "Not enrolled",
  "Awaiting payment",
  "Active",
  "On hold",
  "Completed",
  "Withdrawn",
] as const
export type StudentStage = (typeof studentStages)[number]

type StoredStatus =
  "ENROLLED" | "ACTIVE" | "ON_HOLD" | "COMPLETED" | "WITHDRAWN"
type EnrolmentStatus = "PENDING_PAYMENT" | "ACTIVE" | "COMPLETED" | "CANCELLED"

/** What to do next for a student at each stage (shown on the profile). */
export const nextStep: Partial<Record<StudentStage, string>> = {
  "Not enrolled": "Enrol them in a batch to start classes and fees.",
  "Awaiting payment": "Record the first payment to make them active.",
}

export function studentStage(
  status: StoredStatus,
  enrolments: EnrolmentStatus[],
): StudentStage {
  if (status === "ON_HOLD") return "On hold"
  if (status === "COMPLETED") return "Completed"
  if (status === "WITHDRAWN") return "Withdrawn"
  const live = enrolments.filter(
    (e) => e === "PENDING_PAYMENT" || e === "ACTIVE",
  )
  if (live.includes("ACTIVE")) return "Active"
  if (live.length) return "Awaiting payment"
  if (enrolments.includes("COMPLETED")) return "Completed"
  return "Not enrolled"
}
