import { ArrowDownRight, ArrowUpRight, type LucideIcon } from "lucide-react"
import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"

const tones = {
  navy: "bg-navy-700/10 text-navy-700 dark:bg-wave-400/15 dark:text-wave-400",
  ocean: "bg-ocean-500/10 text-ocean-500 dark:text-wave-400",
  success: "bg-success/10 text-success",
  warning: "bg-warning/10 text-warning",
  danger: "bg-destructive/10 text-destructive",
}

type StatCardProps = {
  label: string
  value: string
  icon: LucideIcon
  tone?: keyof typeof tones
  /** Percentage change vs. the previous period; positive is shown green. */
  change?: number
  hint?: string
}

export function StatCard({
  label,
  value,
  icon: Icon,
  tone = "navy",
  change,
  hint,
}: StatCardProps) {
  const up = change !== undefined && change >= 0

  return (
    <Card className="gap-0 p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums">
            {value}
          </p>
        </div>
        <span
          className={cn(
            "grid size-10 shrink-0 place-items-center rounded-xl",
            tones[tone],
          )}
        >
          <Icon className="size-5" />
        </span>
      </div>
      {(change !== undefined || hint) && (
        <div className="mt-3 flex items-center gap-1.5 text-xs">
          {change !== undefined && (
            <span
              className={cn(
                "inline-flex items-center gap-0.5 font-medium",
                up ? "text-success" : "text-destructive",
              )}
            >
              {up ? (
                <ArrowUpRight className="size-3.5" />
              ) : (
                <ArrowDownRight className="size-3.5" />
              )}
              {Math.abs(change)}%
            </span>
          )}
          {hint && <span className="text-muted-foreground">{hint}</span>}
        </div>
      )}
    </Card>
  )
}
