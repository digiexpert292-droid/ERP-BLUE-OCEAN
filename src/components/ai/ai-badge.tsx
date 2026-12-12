import { Sparkles } from "lucide-react"
import { cn } from "@/lib/utils"

/** Marks content written by AI: a suggestion a person must check before using. */
export function AiBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full bg-violet-500/10 px-2 py-0.5 text-xs font-medium text-violet-700 ring-1 ring-violet-500/20 dark:text-violet-300",
        className,
      )}
    >
      <Sparkles className="size-3" /> AI suggestion
    </span>
  )
}
