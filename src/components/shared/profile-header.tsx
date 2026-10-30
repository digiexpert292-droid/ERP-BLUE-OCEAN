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
      <Card className="mb-6 gap-0 overflow-hidden p-0">
        <div className="h-16 bg-gradient-to-r from-navy-900 via-navy-700 to-wave-500" />
        <div className="flex flex-col gap-4 px-5 pb-5 sm:flex-row sm:items-end">
          <div className="-mt-8 shrink-0">
            {avatar ? (
              <Avatar className="size-16 ring-4 ring-card">
                <AvatarFallback className="bg-wave-100 text-lg font-semibold text-navy-700 dark:bg-wave-400/20 dark:text-wave-400">
                  {initials(title)}
                </AvatarFallback>
              </Avatar>
            ) : Icon ? (
              <span className="grid size-16 place-items-center rounded-2xl bg-card text-navy-700 shadow-sm ring-4 ring-card dark:text-wave-400">
                <Icon className="size-7" />
              </span>
            ) : null}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight text-navy-900 dark:text-white">
                {title}
              </h1>
              {badges}
            </div>
            {subtitle && (
              <p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p>
            )}
            {meta && (
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                {meta.map((m) => (
                  <span
                    key={m.label}
                    className="inline-flex items-center gap-1.5"
                  >
                    <m.icon className="size-3.5" /> {m.label}
                  </span>
                ))}
              </div>
            )}
          </div>
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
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
