import { FileText, Link2, PlayCircle, BookOpenText } from "lucide-react"
import type { LessonType } from "@/lib/mock/lms"
import { cn } from "@/lib/utils"

const icons = {
  Video: PlayCircle,
  Reading: BookOpenText,
  File: FileText,
  Link: Link2,
}
const tones = {
  Video: "bg-rose-50 text-rose-600 dark:bg-rose-400/15 dark:text-rose-300",
  Reading: "bg-wave-100 text-navy-700 dark:bg-wave-400/15 dark:text-wave-300",
  File: "bg-amber-50 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300",
  Link: "bg-emerald-50 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300",
}

export function LessonTypeIcon({
  type,
  className,
}: {
  type: LessonType
  className?: string
}) {
  const Icon = icons[type]
  return (
    <span
      className={cn(
        "grid size-8 shrink-0 place-items-center rounded-lg",
        tones[type],
        className,
      )}
    >
      <Icon className="size-4" />
    </span>
  )
}
