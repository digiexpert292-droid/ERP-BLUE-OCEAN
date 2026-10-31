"use client"

import { useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { CheckCircle2, ExternalLink, LifeBuoy, Reply } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldLabel } from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import { EmptyState } from "@/components/shared/empty-state"
import { StatusBadge, type StatusTone } from "@/components/shared/status-badge"
import { cn } from "@/lib/utils"

export type TicketRow = {
  id: string
  slug: string
  institute: string
  subdomain: string
  subject: string
  priority: "Low" | "Normal" | "High"
  status: "Open" | "Waiting" | "Resolved"
  opened: string
  by: string
}

const filters = ["All", "Open", "Waiting", "Resolved"] as const

const priorityTone: Record<TicketRow["priority"], StatusTone> = {
  High: "danger",
  Normal: "info",
  Low: "neutral",
}

const statusTone: Record<TicketRow["status"], StatusTone> = {
  Open: "warning",
  Waiting: "info",
  Resolved: "success",
}

/** Tickets institutes raise with the product team: filter, reply, resolve. */
export function SupportInbox({ tickets: initial }: { tickets: TicketRow[] }) {
  const [tickets, setTickets] = useState(initial)
  const [filter, setFilter] = useState<(typeof filters)[number]>("Open")
  const [replying, setReplying] = useState<TicketRow | null>(null)
  const [message, setMessage] = useState("")
  const shown = tickets.filter((t) => filter === "All" || t.status === filter)

  const update = (id: string, status: TicketRow["status"]) =>
    setTickets((list) => list.map((t) => (t.id === id ? { ...t, status } : t)))

  return (
    <>
      <div
        role="tablist"
        aria-label="Ticket status"
        className="mb-4 flex flex-wrap gap-1.5"
      >
        {filters.map((f) => (
          <button
            key={f}
            type="button"
            role="tab"
            aria-selected={filter === f}
            onClick={() => setFilter(f)}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-medium hover:bg-accent",
              filter === f &&
                "border-primary bg-primary text-primary-foreground hover:bg-primary/90",
            )}
          >
            {f}{" "}
            <span className="tabular-nums opacity-70">
              {f === "All"
                ? tickets.length
                : tickets.filter((t) => t.status === f).length}
            </span>
          </button>
        ))}
      </div>

      {shown.length ? (
        <div className="grid gap-3">
          {shown.map((t) => (
            <Card key={t.id} className="gap-0 p-4">
              <div className="flex flex-wrap items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                    {t.subject}
                    <StatusBadge
                      status={t.priority}
                      tone={priorityTone[t.priority]}
                    />
                    <StatusBadge
                      status={t.status}
                      tone={statusTone[t.status]}
                    />
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    <span className="font-mono">{t.id}</span> ·{" "}
                    <Link
                      href={`/platform/institutes/${t.slug}`}
                      className="hover:underline"
                    >
                      {t.institute}
                    </Link>{" "}
                    · {t.by} · {t.opened}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      const { protocol, host } = window.location
                      window.open(
                        `${protocol}//${t.subdomain}.${host}/login?next=/admin`,
                        "_blank",
                        "noopener",
                      )
                    }}
                  >
                    <ExternalLink /> Open as admin
                  </Button>
                  {t.status !== "Resolved" && (
                    <>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setMessage("")
                          setReplying(t)
                        }}
                      >
                        <Reply /> Reply
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          update(t.id, "Resolved")
                          toast.success(`${t.id} resolved`, {
                            description: `${t.by} is told by email. (Demo)`,
                          })
                        }}
                      >
                        <CheckCircle2 /> Resolve
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={LifeBuoy}
          title="Nothing here"
          description={`No ${filter.toLowerCase()} tickets.`}
        />
      )}

      <Dialog open={!!replying} onOpenChange={(o) => !o && setReplying(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Reply to {replying?.institute}</DialogTitle>
            <DialogDescription>{replying?.subject}</DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="ticket-reply">Message</FieldLabel>
            <Textarea
              id="ticket-reply"
              rows={5}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          </Field>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReplying(null)}>
              Cancel
            </Button>
            <Button
              disabled={message.trim().length < 3}
              onClick={() => {
                if (replying) {
                  update(replying.id, "Waiting")
                  toast.success(`Reply sent to ${replying.by}`, {
                    description: "Ticket now waits for the institute. (Demo)",
                  })
                }
                setReplying(null)
              }}
            >
              Send reply
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
