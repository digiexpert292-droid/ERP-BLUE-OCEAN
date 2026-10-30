import { Check } from "lucide-react"
import { cn } from "@/lib/utils"

/** Horizontal progress for multi-step flows (wizards). */
export function Stepper({
  steps,
  current,
}: {
  steps: string[]
  current: number
}) {
  return (
    <ol className="mb-6 flex items-center gap-2 overflow-x-auto">
      {steps.map((label, i) => {
        const done = i < current
        const active = i === current
        return (
          <li key={label} className="flex shrink-0 items-center gap-2">
            <span
              className={cn(
                "grid size-7 place-items-center rounded-full text-xs font-semibold ring-1",
                done && "bg-success text-white ring-success",
                active && "bg-primary text-primary-foreground ring-primary",
                !done && !active && "bg-card text-muted-foreground ring-border",
              )}
              aria-current={active ? "step" : undefined}
            >
              {done ? <Check className="size-3.5" /> : i + 1}
            </span>
            <span
              className={cn(
                "text-sm",
                active ? "font-medium" : "text-muted-foreground",
              )}
            >
              {label}
            </span>
            {i < steps.length - 1 && (
              <span className="mx-1 h-px w-8 bg-border sm:w-12" />
            )}
          </li>
        )
      })}
    </ol>
  )
}
