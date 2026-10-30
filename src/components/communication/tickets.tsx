"use client"

import { useState } from "react"
import Link from "next/link"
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
import type { Ticket, TicketStatus } from "@/lib/mock/communication"
import { TODAY, formatDate } from "@/lib/time"
import { cn } from "@/lib/utils"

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
const categories: Ticket["category"][] = [
  "Login & account",
  "Fees",
  "Classes",
  "Technical",
  "Certificates",
  "Other",
]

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
        getValue<string>() ?? <span className="text-warning">Unassigned</span>,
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
  me,
  staffView,
  assignees = [],
}: {
  ticket: Ticket
  me: string
  staffView: boolean
  assignees?: string[]
}) {
  const [t, setT] = useState(ticket)
  const [reply, setReply] = useState("")

  function update(patch: Partial<Ticket>, msg: string) {
    setT((x) => ({ ...x, ...patch }))
    toast.success(msg)
  }

  function send() {
    if (!reply.trim()) return
    const at = `${TODAY} ${new Date().toTimeString().slice(0, 5)}`
    setT((x) => ({
      ...x,
      replies: [...x.replies, { from: me, body: reply.trim(), at }],
      updated: at,
      status: staffView
        ? x.status === "Open"
          ? "In progress"
          : x.status
        : x.status === "Waiting"
          ? "Open"
          : x.status,
    }))
    setReply("")
    toast.success("Reply sent", {
      description: staffView
        ? `${t.raisedBy} is notified.`
        : "Support is notified.",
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
        {t.status !== "Resolved" || staffView ? (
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
              disabled={!reply.trim()}
              onClick={send}
            >
              <Send /> Send reply
            </Button>
          </div>
        ) : (
          <p className="border-t p-4 text-sm text-muted-foreground">
            This ticket is resolved. Open a new one if you still need help.
          </p>
        )}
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
                value={t.assignee ?? null}
                items={assignees.map((a) => ({ value: a, label: a }))}
                onValueChange={(v) =>
                  v && update({ assignee: v }, `Assigned to ${v}`)
                }
              >
                <SelectTrigger id="tk-assignee" className="w-full">
                  <SelectValue placeholder="Unassigned" />
                </SelectTrigger>
                <SelectContent>
                  {assignees.map((a) => (
                    <SelectItem key={a} value={a}>
                      {a}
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

/** Student/trainer view: their own tickets, open one to read it, raise a new one. */
export function MyTickets({
  initial,
  me,
  role,
}: {
  initial: Ticket[]
  me: string
  role: Ticket["raisedByRole"]
}) {
  const [list, setList] = useState(initial)
  const [openId, setOpenId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [subject, setSubject] = useState("")
  const [category, setCategory] = useState<Ticket["category"]>("Classes")
  const [body, setBody] = useState("")
  const current = list.find((t) => t.id === openId)

  function create() {
    const at = `${TODAY} ${new Date().toTimeString().slice(0, 5)}`
    const t: Ticket = {
      id: `TCK-${1043 + list.length}`,
      subject: subject.trim(),
      category,
      priority: "Normal",
      status: "Open",
      raisedBy: me,
      raisedByRole: role,
      created: at,
      updated: at,
      replies: [{ from: me, body: body.trim(), at }],
    }
    setList((l) => [t, ...l])
    setOpenId(t.id)
    setCreating(false)
    setSubject("")
    setBody("")
    toast.success(`Ticket ${t.id} created`, {
      description: "We usually reply within one working day.",
    })
  }

  return (
    <>
      <div className="mb-4 flex justify-end">
        <Button onClick={() => setCreating(true)}>
          <Plus /> New ticket
        </Button>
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
            key={current.id}
            ticket={current}
            me={me}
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
              disabled={subject.trim().length < 4 || body.trim().length < 10}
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
