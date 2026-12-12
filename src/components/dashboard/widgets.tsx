import Link from "next/link"
import { AlertTriangle, ChevronRight, Info } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { TodayClasses } from "@/components/dashboard/today-classes"
import type {
  DashboardAlert as Alert,
  DashboardApproval as Approval,
} from "@/server/modules/insights/dashboard"
import { cn } from "@/lib/utils"
import type { SessionView } from "@/server/modules/schedule/sessions"

const alertStyles = {
  danger: {
    icon: AlertTriangle,
    className: "bg-destructive/10 text-destructive",
  },
  warning: { icon: AlertTriangle, className: "bg-warning/10 text-warning" },
  info: {
    icon: Info,
    className: "bg-ocean-500/10 text-ocean-500 dark:text-wave-400",
  },
}

export function AlertsCard({ alerts }: { alerts: Alert[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Alerts</CardTitle>
        <CardDescription>Needs attention</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        {alerts.map((a) => {
          const style = alertStyles[a.tone]
          return (
            <Link
              key={a.id}
              href={a.href}
              className="flex gap-3 rounded-lg border p-3 hover:bg-accent/50"
            >
              <span
                className={cn(
                  "grid size-8 shrink-0 place-items-center rounded-lg",
                  style.className,
                )}
              >
                <style.icon className="size-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-medium">{a.title}</span>
                <span className="block text-xs text-muted-foreground">
                  {a.detail}
                </span>
              </span>
            </Link>
          )
        })}
        {!alerts.length && (
          <p className="text-sm text-muted-foreground">All clear.</p>
        )}
      </CardContent>
    </Card>
  )
}

export function ApprovalsCard({
  items,
  title = "Waiting for approval",
}: {
  items: Approval[]
  title?: string
}) {
  const total = items.reduce((n, i) => n + i.count, 0)
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>
          {total ? `${total} items need a decision` : "Nothing waiting"}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="grid gap-2">
          {items.map((i) => (
            <li key={i.label}>
              <Link
                href={i.href}
                className="flex items-center justify-between gap-2 rounded-lg border p-3 text-sm hover:bg-accent/50"
              >
                {i.label}
                <span className="inline-flex items-center gap-1">
                  <span
                    className={cn(
                      "rounded-full px-2 text-xs font-semibold tabular-nums",
                      i.count
                        ? "bg-warning/15 text-warning"
                        : "text-muted-foreground",
                    )}
                  >
                    {i.count}
                  </span>
                  <ChevronRight className="size-4 text-muted-foreground" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}

export function TodayClassesCard({
  sessions,
  className,
}: {
  sessions: SessionView[]
  className?: string
}) {
  const classes = sessions.map((s) => ({
    id: s.id,
    time: s.start,
    batch: s.batch,
    topic: s.topic,
    trainer: s.trainers.join(", ") || "Unassigned",
    room: s.room,
    status: s.status,
  }))
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Today&apos;s classes</CardTitle>
        <CardDescription>{classes.length} sessions today</CardDescription>
        <CardAction>
          <Button
            variant="ghost"
            size="sm"
            nativeButton={false}
            render={<Link href="/admin/classes" />}
          >
            View all
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        {classes.length ? (
          <TodayClasses classes={classes} />
        ) : (
          <p className="text-sm text-muted-foreground">No classes today.</p>
        )}
      </CardContent>
    </Card>
  )
}
