"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import type { ColumnDef } from "@tanstack/react-table"
import { LifeBuoy, Plus, Send } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { DataTable } from "@/components/shared/data-table"
import { EmptyState } from "@/components/shared/empty-state"
import { PersonCell } from "@/components/shared/person-cell"
import { StatusBadge, type StatusTone } from "@/components/shared/status-badge"
import {
  TICKET_CATEGORIES,
  type Ticket,
  type TicketStatus,
} from "@/lib/comms-rules"
import { formatDate } from "@/lib/time"
import { cn } from "@/lib/utils"
import {
  raiseTicket,
  replyTicket,
  updateTicket,
} from "@/server/modules/comms/actions"

export const ticketTone: Record<TicketStatus, StatusTone> = {
  Open: "info",
  "In progress": "warning",
  Waiting: "neutral",
  Resolved: "success",
}
const priorityTone: Record<Ticket["priority"], StatusTone> = {
  Low: "neutral",
  Normal: "info",
  High: "danger",
}
const NOBODY = "__nobody__"
const categories: Ticket["category"][] = [...TICKET_CATEGORIES]

const when = (at: string) =>
  `${formatDate(at.slice(0, 10), { day: "numeric", month: "short" })} ${at.slice(11)}`

export function TicketsTable({ data }: { data: Ticket[] }) {
  const columns: ColumnDef<Ticket>[] = [
    {
      accessorKey: "subject",
      header: "Ticket",
      cell: ({ row }) => (
        <Link
          href={`/admin/tickets/${row.original.id}`}
          className="block leading-tight"
        >
          <span className="font-medium hover:text-ocean-500 dark:hover:text-wave-400">
            {row.original.subject}
          </span>
          <span className="block font-mono text-xs text-muted-foreground">
            {row.original.id}
          </span>
        </Link>
      ),
    },
    {
      accessorKey: "raisedBy",
      header: "From",
      cell: ({ row }) => (
        <PersonCell
          name={row.original.raisedBy}
          sub={row.original.raisedByRole}
        />
      ),
    },
    { accessorKey: "category", header: "Category", filterFn: "equalsString" },
    {
      accessorKey: "priority",
      header: "Priority",
      filterFn: "equalsString",
      cell: ({ getValue }) => (
        <StatusBadge
          status={getValue<string>()}
          tone={priorityTone[getValue<Ticket["priority"]>()]}
        />
      ),
    },
    {
      accessorKey: "assignee",
      header: "Assigned to",
      cell: ({ getValue }) =>
        getValue<string | undefined>() ?? (
          <span className="text-warning">Unassigned</span>
        ),
    },
    {
      accessorKey: "updated",
      header: "Updated",
      cell: ({ getValue }) => (
        <span className="whitespace-nowrap text-muted-foreground">
          {when(getValue<string>())}
        </span>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      filterFn: "equalsString",
      cell: ({ getValue }) => (
        <StatusBadge
          status={getValue<string>()}
          tone={ticketTone[getValue<TicketStatus>()]}
        />
      ),
    },
  ]
  return (
    <DataTable
      columns={columns}
      data={data}
      searchPlaceholder="Search subject, person, ticket…"
      filters={[
        {
          columnId: "status",
          title: "Statuses",
          options: Object.keys(ticketTone),
        },
        { columnId: "category", title: "Categories", options: categories },
        {
          columnId: "priority",
          title: "Priorities",
          options: ["Low", "Normal", "High"],
        },
      ]}
      exportFileName="tickets"
    />
  )
}

/** Conversation on one ticket. Staff also change status, priority and assignee. */
export function TicketThread({
  ticket,
  staffView,
  assignees = [],
}: {
  ticket: Ticket
  staffView: boolean
  assignees?: { id: string; name: string }[]
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [t, setT] = useState(ticket)
  const [reply, setReply] = useState("")

  function update(
    patch: {
      status?: TicketStatus
      priority?: Ticket["priority"]
      assigneeId?: string | null
    },
    msg: string,
  ) {
    const before = t
    setT((x) => ({
      ...x,
      ...(patch.status ? { status: patch.status } : {}),
      ...(patch.priority ? { priority: patch.priority } : {}),
      ...(patch.assigneeId !== undefined
        ? {
            assigneeId: patch.assigneeId ?? undefined,
            assignee: assignees.find((a) => a.id === patch.assigneeId)?.name,
          }
        : {}),
    }))
    startTransition(async () => {
      const r = await updateTicket({ number: t.id, ...patch })
      if (r.ok) toast.success(msg)
      else {
        setT(before)
        toast.error(r.error)
      }
    })
  }

  function send() {
    const body = reply.trim()
    if (!body) return
    startTransition(async () => {
      const r = await replyTicket({ number: t.id, body })
      if (!r.ok) {
        toast.error(r.error)
        return
      }
      setReply("")
      toast.success("Reply sent", {
        description: staffView
          ? `${t.raisedBy} is notified.`
          : "Support is notified.",
      })
      router.refresh()
      setT((x) => ({ ...x, status: r.data.status }))
    })
  }

  return (
    <div className={cn("grid gap-4", staffView && "lg:grid-cols-[1fr_280px]")}>
      <Card className="gap-0 p-0">
        <ol className="grid gap-4 p-4">
          {t.replies.map((r, i) => {
            const fromRequester = r.from === t.raisedBy
            return (
              <li
                key={i}
                className={cn(
                  "rounded-xl p-3 text-sm",
                  fromRequester
                    ? "bg-muted/60"
                    : "bg-wave-50 ring-1 ring-wave-200 dark:bg-wave-400/10 dark:ring-wave-400/20",
                )}
              >
                <p className="mb-1 text-xs font-medium">
                  {r.from}{" "}
                  <span className="font-normal text-muted-foreground">
                    · {when(r.at)}
                  </span>
                </p>
                <p className="whitespace-pre-wrap">{r.body}</p>
              </li>
            )
          })}
        </ol>
        {t.status === "Resolved" && !staffView && (
          <p className="border-t px-4 pt-3 text-xs text-muted-foreground">
            This ticket is resolved. Replying reopens it.
          </p>
        )}
        <div className="grid gap-2 border-t p-4">
          <Textarea
            rows={3}
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            placeholder="Write a reply"
            aria-label="Reply"
          />
          <Button
            className="justify-self-end"
            disabled={!reply.trim() || pending}
            onClick={send}
          >
            <Send /> Send reply
          </Button>
        </div>
      </Card>

      {staffView && (
        <Card className="h-fit">
          <CardContent className="grid gap-4">
            <Field>
              <FieldLabel htmlFor="tk-status">Status</FieldLabel>
              <Select
                value={t.status}
                items={Object.keys(ticketTone).map((s) => ({
                  value: s,
                  label: s,
                }))}
                onValueChange={(v) =>
                  v && update({ status: v as TicketStatus }, `Status: ${v}`)
                }
              >
                <SelectTrigger id="tk-status" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.keys(ticketTone).map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor="tk-assignee">Assigned to</FieldLabel>
              <Select
                value={t.assigneeId ?? null}
                items={[
                  ...assignees.map((a) => ({ value: a.id, label: a.name })),
                  { value: NOBODY, label: "Unassigned" },
                ]}
                onValueChange={(v) =>
                  v &&
                  (v === NOBODY
                    ? t.assigneeId &&
                      update({ assigneeId: null }, "Nobody is assigned now")
                    : update(
                        { assigneeId: v },
                        `Assigned to ${assignees.find((a) => a.id === v)?.name}`,
                      ))
                }
              >
                <SelectTrigger id="tk-assignee" className="w-full">
                  <SelectValue placeholder="Unassigned" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NOBODY}>Unassigned</SelectItem>
                  {assignees.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor="tk-priority">Priority</FieldLabel>
              <Select
                value={t.priority}
                items={["Low", "Normal", "High"].map((p) => ({
                  value: p,
                  label: p,
                }))}
                onValueChange={(v) =>
                  v &&
                  update(
                    { priority: v as Ticket["priority"] },
                    `Priority: ${v}`,
                  )
                }
              >
                <SelectTrigger id="tk-priority" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {["Low", "Normal", "High"].map((p) => (
                    <SelectItem key={p} value={p}>
                      {p}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <dl className="grid gap-1 border-t pt-3 text-xs">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">From</dt>
                <dd>
                  {t.raisedBy} ({t.raisedByRole})
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Category</dt>
                <dd>{t.category}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Opened</dt>
                <dd>{when(t.created)}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

/** "New ticket" button with its form. */
export function NewTicket({
  onCreated,
}: {
  /** Called with the ticket's number. */
  onCreated?: (number: string) => void
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [creating, setCreating] = useState(false)
  const [subject, setSubject] = useState("")
  const [category, setCategory] = useState<Ticket["category"]>("Classes")
  const [body, setBody] = useState("")

  function create() {
    startTransition(async () => {
      const r = await raiseTicket({
        subject: subject.trim(),
        category,
        body: body.trim(),
      })
      if (!r.ok) {
        toast.error(r.error)
        return
      }
      setCreating(false)
      setSubject("")
      setBody("")
      onCreated?.(r.data.number)
      router.refresh()
      toast.success(`Ticket ${r.data.number} created`, {
        description: "We usually reply within one working day.",
      })
    })
  }

  return (
    <>
      <Button onClick={() => setCreating(true)}>
        <Plus /> New ticket
      </Button>
      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New support ticket</DialogTitle>
            <DialogDescription>
              Tell us what is wrong; the right team picks it up.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <Field>
              <FieldLabel htmlFor="nt-cat">Category</FieldLabel>
              <Select
                value={category}
                items={categories.map((c) => ({ value: c, label: c }))}
                onValueChange={(v) => v && setCategory(v as Ticket["category"])}
              >
                <SelectTrigger id="nt-cat" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor="nt-sub">Subject</FieldLabel>
              <Input
                id="nt-sub"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="nt-body">Details</FieldLabel>
              <Textarea
                id="nt-body"
                rows={4}
                value={body}
                onChange={(e) => setBody(e.target.value)}
              />
            </Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreating(false)}>
              Cancel
            </Button>
            <Button
              disabled={
                pending || subject.trim().length < 4 || body.trim().length < 10
              }
              onClick={create}
            >
              Submit ticket
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

/** Everyone's own view: their tickets, open one to read it, raise a new one. */
export function MyTickets({ initial }: { initial: Ticket[] }) {
  const list = initial
  const [openId, setOpenId] = useState<string | null>(null)
  const current = list.find((t) => t.id === openId)

  return (
    <>
      <div className="mb-4 flex justify-end">
        <NewTicket onCreated={setOpenId} />
      </div>
      {current ? (
        <div className="grid gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => setOpenId(null)}>
              ← All tickets
            </Button>
            <h2 className="font-semibold">{current.subject}</h2>
            <StatusBadge
              status={current.status}
              tone={ticketTone[current.status]}
            />
          </div>
          <TicketThread
            key={`${current.id}-${current.updated}`}
            ticket={current}
            staffView={false}
          />
        </div>
      ) : list.length ? (
        <Card className="gap-0 p-0">
          <ul className="divide-y">
            {list.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  onClick={() => setOpenId(t.id)}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-muted/50"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{t.subject}</p>
                    <p className="text-xs text-muted-foreground">
                      {t.id} · {t.category} · updated {when(t.updated)}
                    </p>
                  </div>
                  <StatusBadge status={t.status} tone={ticketTone[t.status]} />
                </button>
              </li>
            ))}
          </ul>
        </Card>
      ) : (
        <EmptyState
          icon={LifeBuoy}
          title="No tickets yet"
          description="Raise a ticket for help with classes, fees, login or certificates."
        />
      )}
    </>
  )
}
