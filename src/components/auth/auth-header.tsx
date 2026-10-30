import type { LucideIcon } from "lucide-react"

export function AuthHeader({
  title,
  description,
  icon: Icon,
}: {
  title: string
  description: React.ReactNode
  icon?: LucideIcon
}) {
  return (
    <div className="mb-7">
      {Icon && (
        <span className="mb-5 grid size-11 place-items-center rounded-xl bg-wave-100 text-navy-700 dark:bg-wave-400/15 dark:text-wave-400">
          <Icon className="size-5" />
        </span>
      )}
      <h1 className="text-2xl font-semibold tracking-tight text-navy-900 dark:text-white">
        {title}
      </h1>
      <p className="mt-1.5 text-sm text-muted-foreground">{description}</p>
    </div>
  )
}
