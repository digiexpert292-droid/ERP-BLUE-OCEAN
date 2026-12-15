import Link from "next/link"
import { ArrowLeft, type LucideIcon } from "lucide-react"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { initials } from "@/lib/format"

type Meta = { icon: LucideIcon; label: string }

type ProfileHeaderProps = {
  backHref: string
  backLabel: string
  title: string
  subtitle?: string
  /** Shows initials in an avatar; omit for things like courses and batches. */
  avatar?: boolean
  /** Icon in place of the avatar. */
  icon?: LucideIcon
  badges?: React.ReactNode
  meta?: Meta[]
  actions?: React.ReactNode
}

/** Top card on every detail page: identity, status badges, key facts and actions. */
export function ProfileHeader({
  backHref,
  backLabel,
  title,
  subtitle,
  avatar,
  icon: Icon,
  badges,
  meta,
  actions,
}: ProfileHeaderProps) {
  return (
    <>
      <Link
        href={backHref}
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> {backLabel}
      </Link>
      <Card className="mb-6 gap-0 p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
          <div className="flex min-w-0 flex-1 items-start gap-4">
            {avatar ? (
              <Avatar className="size-14 shrink-0">
                <AvatarFallback className="bg-wave-100 text-base font-semibold text-navy-700 dark:bg-wave-400/20 dark:text-wave-400">
                  {initials(title)}
                </AvatarFallback>
              </Avatar>
            ) : Icon ? (
              <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-wave-100 text-navy-700 dark:bg-wave-400/15 dark:text-wave-400">
                <Icon className="size-6" />
              </span>
            ) : null}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-xl font-semibold tracking-tight text-navy-900 dark:text-white">
                  {title}
                </h1>
                {badges}
              </div>
              {subtitle && (
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {subtitle}
                </p>
              )}
              {meta && meta.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-muted-foreground">
                  {meta.map((m) => (
                    <span
                      key={m.label}
                      className="inline-flex items-center gap-1.5"
                    >
                      <m.icon className="size-4 shrink-0" /> {m.label}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
          {actions && (
            <div className="flex flex-wrap gap-2 lg:justify-end">{actions}</div>
          )}
        </div>
      </Card>
    </>
  )
}

export function BackButton({ href, label }: { href: string; label: string }) {
  return (
    <Button
      variant="ghost"
      size="sm"
      nativeButton={false}
      render={<Link href={href} />}
    >
      <ArrowLeft /> {label}
    </Button>
  )
}
