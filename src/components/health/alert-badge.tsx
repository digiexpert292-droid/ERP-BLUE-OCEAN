import { HeartPulse } from "lucide-react"
import { cn } from "@/lib/utils"

/** Red badge staff see next to a student with an allergy or a serious condition. No sample data. */
export function HealthAlertBadge({
  alert,
  className,
}: {
  alert: string | null
  className?: string
}) {
  if (!alert) return null
  return (
    <span
      title={alert}
      className={cn(
        "inline-flex max-w-full items-center gap-1 rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-medium text-destructive ring-1 ring-destructive/20 ring-inset",
        className,
      )}
    >
      <HeartPulse className="size-3 shrink-0" />
      <span className="truncate">{alert}</span>
    </span>
  )
}
