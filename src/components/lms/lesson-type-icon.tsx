import {
  BookOpenText,
  Code2,
  FileQuestion,
  FileText,
  Headphones,
  Link2,
  NotebookPen,
  Package,
  PlayCircle,
  Radio,
  type LucideIcon,
} from "lucide-react"
import type { LessonType } from "@/lib/lms-rules"
import { cn } from "@/lib/utils"

const icons: Record<LessonType, LucideIcon> = {
  Video: PlayCircle,
  Reading: BookOpenText,
  File: FileText,
  Link: Link2,
  Audio: Headphones,
  Embed: Code2,
  Package: Package,
  Live: Radio,
  Assignment: NotebookPen,
  Quiz: FileQuestion,
}
const tones: Record<LessonType, string> = {
  Video: "bg-rose-50 text-rose-600 dark:bg-rose-400/15 dark:text-rose-300",
  Reading: "bg-wave-100 text-navy-700 dark:bg-wave-400/15 dark:text-wave-300",
  File: "bg-amber-50 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300",
  Link: "bg-emerald-50 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300",
  Audio:
    "bg-violet-50 text-violet-700 dark:bg-violet-400/15 dark:text-violet-300",
  Embed: "bg-slate-100 text-slate-700 dark:bg-slate-400/15 dark:text-slate-300",
  Package: "bg-sky-50 text-sky-700 dark:bg-sky-400/15 dark:text-sky-300",
  Live: "bg-red-50 text-red-600 dark:bg-red-400/15 dark:text-red-300",
  Assignment:
    "bg-orange-50 text-orange-700 dark:bg-orange-400/15 dark:text-orange-300",
  Quiz: "bg-teal-50 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300",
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
