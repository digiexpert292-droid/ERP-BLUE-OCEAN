import type { StatusTone } from "@/components/shared/status-badge"
import type { ContractRow, LeaveStatus, PayrollStatus } from "@/lib/hr-rules"

// Badge colours for HR screens. Data-free, so server and client components
// can both import it.

export const docTone: Record<"Pending" | "Verified" | "Rejected", StatusTone> =
  {
    Pending: "warning",
    Verified: "success",
    Rejected: "danger",
  }

export const contractTone: Record<ContractRow["state"], StatusTone> = {
  Active: "success",
  "Ending soon": "warning",
  Expired: "danger",
  "Not started": "info",
  "No contract": "neutral",
}

export const leaveTone: Record<LeaveStatus, StatusTone> = {
  Pending: "warning",
  Approved: "success",
  Rejected: "danger",
  Cancelled: "neutral",
}

export const payrollTone: Record<PayrollStatus, StatusTone> = {
  Draft: "warning",
  Approved: "info",
  Paid: "success",
}
