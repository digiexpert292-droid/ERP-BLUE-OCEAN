import "server-only"
import { campusToday } from "@/lib/time"
import { ActionError } from "@/server/actions/define-action"

const fieldError = (message: string) =>
  new ActionError(message, { leftOn: [message] })

/**
 * The last working day to store for a staff member or trainer. Payroll pays
 * them up to and including it. Someone made inactive without one left today;
 * someone who was inactive already keeps what is stored, so that editing an
 * old record never puts them back on the payroll.
 */
export function leavingDate(
  input: { status: string; joined?: string; leftOn?: string },
  saved: { status: string; leftOn: Date | null; joinedOn: Date },
): Date | null {
  if (input.status !== "Inactive") return null
  const today = campusToday()
  if (!input.leftOn)
    return saved.status === "INACTIVE" ? saved.leftOn : new Date(today)
  if (input.leftOn > today)
    throw fieldError("The last working day can't be in the future.")
  const joined = input.joined ?? saved.joinedOn.toISOString().slice(0, 10)
  if (input.leftOn < joined)
    throw fieldError("The last working day is before the joining date.")
  return new Date(input.leftOn)
}
