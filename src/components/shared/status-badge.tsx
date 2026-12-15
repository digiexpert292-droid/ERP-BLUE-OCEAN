import { cn } from "@/lib/utils"

const toneClasses = {
  success: "bg-success/10 text-success ring-success/20",
  warning: "bg-warning/10 text-warning ring-warning/25",
  danger: "bg-destructive/10 text-destructive ring-destructive/20",
  info: "bg-ocean-500/10 text-ocean-600 ring-ocean-500/20 dark:text-wave-400",
  neutral: "bg-muted text-muted-foreground ring-border",
}

export type StatusTone = keyof typeof toneClasses

// Statuses used across the plan (students, attendance, fees, classes, approvals).
const statusTones: Record<string, StatusTone> = {
  active: "success",
  enrolled: "info",
  "not enrolled": "neutral",
  "awaiting payment": "warning",
  "on hold": "warning",
  completed: "neutral",
  withdrawn: "danger",
  present: "success",
  late: "warning",
  absent: "danger",
  excused: "info",
  paid: "success",
  partial: "warning",
  due: "info",
  overdue: "danger",
  refunded: "neutral",
  scheduled: "info",
  live: "success",
  cancelled: "danger",
  pending: "warning",
  approved: "success",
  rejected: "danger",
  published: "success",
  draft: "neutral",
  open: "info",
  closed: "neutral",
}

type StatusBadgeProps = {
  status: string
  /** Overrides the tone picked from the status text. */
  tone?: StatusTone
  className?: string
}

export function StatusBadge({ status, tone, className }: StatusBadgeProps) {
  const resolved = tone ?? statusTones[status.toLowerCase()] ?? "neutral"
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset",
        toneClasses[resolved],
        className,
      )}
    >
      <span className="size-1.5 rounded-full bg-current" />
      {status}
    </span>
  )
}
