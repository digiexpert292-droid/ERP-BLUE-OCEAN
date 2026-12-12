import type { StatusTone } from "@/components/shared/status-badge"
import type { CopyStatus, LoanState } from "@/lib/library-rules"

// Display helpers shared by the library screens. No sample data.

export const copyStatusTone: Record<CopyStatus, StatusTone> = {
  Available: "success",
  "On loan": "info",
  Reserved: "warning",
  Missing: "danger",
  Damaged: "danger",
}

export const loanStateTone: Record<LoanState, StatusTone> = {
  Due: "info",
  "Due soon": "warning",
  Overdue: "danger",
  Returned: "neutral",
}
