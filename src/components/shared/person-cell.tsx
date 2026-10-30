import Link from "next/link"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { initials } from "@/lib/format"

/** Avatar + name + secondary line for table rows; links to the detail page when `href` is set. */
export function PersonCell({
  name,
  sub,
  href,
}: {
  name: string
  sub?: string
  href?: string
}) {
  const content = (
    <>
      <Avatar className="size-8">
        <AvatarFallback className="bg-wave-100 text-xs font-semibold text-navy-700 dark:bg-wave-400/15 dark:text-wave-400">
          {initials(name)}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0 leading-tight">
        <p className="truncate font-medium group-hover/person:text-ocean-500 dark:group-hover/person:text-wave-400">
          {name}
        </p>
        {sub && <p className="truncate text-xs text-muted-foreground">{sub}</p>}
      </div>
    </>
  )
  return href ? (
    <Link href={href} className="group/person flex items-center gap-3">
      {content}
    </Link>
  ) : (
    <div className="flex items-center gap-3">{content}</div>
  )
}
