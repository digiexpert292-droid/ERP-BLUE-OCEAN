import { cn } from "@/lib/utils"

export type InfoItem = { label: string; value: React.ReactNode }

/** Label/value pairs in a responsive grid, for profile and detail cards. */
export function InfoList({
  items,
  columns = 2,
  className,
}: {
  items: InfoItem[]
  columns?: 1 | 2 | 3
  className?: string
}) {
  return (
    <dl
      className={cn(
        "grid gap-x-6 gap-y-4",
        columns === 2 && "sm:grid-cols-2",
        columns === 3 && "sm:grid-cols-2 lg:grid-cols-3",
        className,
      )}
    >
      {items.map((item) => (
        <div key={item.label} className="min-w-0">
          <dt className="text-xs font-medium text-muted-foreground">
            {item.label}
          </dt>
          <dd className="mt-0.5 text-sm break-words">{item.value || "—"}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Card section title row with an optional action on the right. */
export function SectionTitle({
  title,
  description,
  action,
}: {
  title: string
  description?: string
  action?: React.ReactNode
}) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div>
        <h2 className="font-semibold">{title}</h2>
        {description && (
          <p className="text-sm text-muted-foreground">{description}</p>
        )}
      </div>
      {action}
    </div>
  )
}
