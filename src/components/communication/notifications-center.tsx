"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import {
  Bell,
  CalendarCheck,
  CalendarOff,
  LifeBuoy,
  MessageSquare,
  Wallet,
  CheckCheck,
  ClipboardList,
  CreditCard,
  FileQuestion,
  Megaphone,
  NotebookPen,
  PartyPopper,
  Presentation,
  type LucideIcon,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { EmptyState } from "@/components/shared/empty-state"
import { toast } from "sonner"
import type { AppNotification, NotificationType } from "@/lib/comms-rules"
import { markNotificationsRead } from "@/server/modules/comms/actions"
import { formatDate } from "@/lib/time"
import { cn } from "@/lib/utils"

export const notificationIcons: Record<NotificationType, LucideIcon> = {
  Class: Presentation,
  Assignment: NotebookPen,
  Quiz: FileQuestion,
  Marks: ClipboardList,
  Fees: CreditCard,
  Announcement: Megaphone,
  Attendance: CalendarCheck,
  Event: PartyPopper,
  Leave: CalendarOff,
  Payroll: Wallet,
  Message: MessageSquare,
  Ticket: LifeBuoy,
}

export function NotificationsCenter({
  initial,
}: {
  initial: AppNotification[]
}) {
  const [items, setItems] = useState(initial)
  const [type, setType] = useState("all")
  const [, startTransition] = useTransition()
  const shown = items.filter((n) => type === "all" || n.type === type)
  const unread = items.filter((n) => n.unread).length
  const typeItems = [
    { value: "all", label: "All types" },
    ...[...new Set(initial.map((n) => n.type))].map((t) => ({
      value: t,
      label: t,
    })),
  ]

  function save(input: { ids: string[] } | { all: true }) {
    startTransition(async () => {
      const r = await markNotificationsRead(input)
      if (!r.ok) toast.error(r.error)
    })
  }

  function read(id: string) {
    if (!items.find((n) => n.id === id)?.unread) return
    setItems((all) =>
      all.map((n) => (n.id === id ? { ...n, unread: false } : n)),
    )
    save({ ids: [id] })
  }

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Select
          value={type}
          items={typeItems}
          onValueChange={(v) => setType(v ?? "all")}
        >
          <SelectTrigger className="h-9 min-w-40" aria-label="Type">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {typeItems.map((t) => (
              <SelectItem key={t.value} value={t.value}>
                {t.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="text-sm text-muted-foreground">{unread} unread</span>
        <Button
          variant="outline"
          size="sm"
          className="ml-auto"
          disabled={!unread}
          onClick={() => {
            setItems((all) => all.map((n) => ({ ...n, unread: false })))
            save({ all: true })
          }}
        >
          <CheckCheck /> Mark all read
        </Button>
      </div>
      {!shown.length ? (
        <EmptyState
          icon={Bell}
          title="No notifications"
          description="Class changes, new work, results and reminders show up here."
        />
      ) : (
        <Card className="gap-0 p-0">
          <ul className="divide-y">
            {shown.map((n) => {
              const Icon = notificationIcons[n.type] ?? Bell
              const body = (
                <div
                  className={cn(
                    "flex items-start gap-3 px-4 py-3",
                    n.unread && "bg-wave-50/70 dark:bg-wave-400/5",
                  )}
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-navy-700 dark:text-wave-400">
                    <Icon className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className={cn("text-sm", n.unread && "font-semibold")}>
                      {n.title}
                    </p>
                    <p className="text-xs text-muted-foreground">{n.detail}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="text-xs text-muted-foreground">
                      {formatDate(n.at.slice(0, 10), {
                        day: "numeric",
                        month: "short",
                      })}{" "}
                      {n.at.slice(11)}
                    </span>
                    {n.unread && (
                      <span
                        className="size-2 rounded-full bg-ocean-500"
                        aria-label="Unread"
                      />
                    )}
                  </div>
                </div>
              )
              return (
                <li key={n.id} onClick={() => read(n.id)}>
                  {n.href ? (
                    <Link href={n.href} className="block hover:bg-muted/40">
                      {body}
                    </Link>
                  ) : (
                    body
                  )}
                </li>
              )
            })}
          </ul>
        </Card>
      )}
    </div>
  )
}
