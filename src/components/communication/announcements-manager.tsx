"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { CalendarClock, Eye, Megaphone, Pencil, Pin, Send } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { EmptyState } from "@/components/shared/empty-state"
import { PersonCell } from "@/components/shared/person-cell"
import { StatusBadge } from "@/components/shared/status-badge"
import type {
  Announcement,
  Audience,
  AudienceOptions,
  Channel,
  Receipt,
} from "@/lib/comms-rules"
import { formatDate } from "@/lib/time"
import { cn } from "@/lib/utils"
import { DeleteButton } from "@/components/shared/delete-button"
import {
  announcementReceipts,
  deleteAnnouncement,
  saveAnnouncement,
} from "@/server/modules/comms/actions"

type AnnouncementsManagerProps = {
  initial: Announcement[]
  audiences: AudienceOptions
  /** The viewer's user id: their own drafts and scheduled posts can be edited. */
  me: string
  /** Shows "New announcement" (desk, or a trainer with the switch on). */
  canPost: boolean
  /** Edits any draft or scheduled post (the desk). */
  canEditAll?: boolean
  /** Trainers post only to their own batches. */
  batchOnly?: boolean
  /** Campus "YYYY-MM-DDTHH:MM" now, for the schedule picker. */
  now: string
}

const channels: { value: Channel; later?: boolean }[] = [
  { value: "Portal" },
  { value: "Email" },
  { value: "WhatsApp", later: true },
  { value: "SMS", later: true },
]

export function AnnouncementsManager({
  initial,
  audiences,
  me,
  canPost,
  canEditAll,
  batchOnly,
  now,
}: AnnouncementsManagerProps) {
  const list = initial
  const [filter, setFilter] = useState("all")
  const [composing, setComposing] = useState(false)
  // A fresh form for each edit.
  const [edits, setEdits] = useState(0)
  const [editing, setEditing] = useState<Announcement | null>(null)
  const [viewing, setViewing] = useState<Announcement | null>(null)
  const [receipts, setReceipts] = useState<Receipt[] | null>(null)

  function openReceipts(a: Announcement) {
    setViewing(a)
    setReceipts(null)
    announcementReceipts(a.id).then(setReceipts)
  }

  const shown = list
    .filter((a) => filter === "all" || a.status === filter)
    .sort(
      (a, b) =>
        Number(b.pinned) - Number(a.pinned) || b.sendAt.localeCompare(a.sendAt),
    )

  return (
    <>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <Tabs value={filter} onValueChange={(v) => setFilter(v as string)}>
          <TabsList>
            {["all", "Sent", "Scheduled", "Draft"].map((s) => (
              <TabsTrigger key={s} value={s} className="px-3">
                {s === "all" ? "All" : s}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        {canPost && (
          <Button
            className="sm:ml-auto"
            onClick={() => {
              setEditing(null)
              setComposing(true)
            }}
          >
            <Megaphone /> New announcement
          </Button>
        )}
      </div>

      {!shown.length && (
        <EmptyState
          icon={Megaphone}
          title="No announcements here"
          description={
            canPost
              ? "Post a message to everyone, a role, a course or a batch."
              : "Announcements sent to you show up here."
          }
        />
      )}
      <div className="grid gap-3">
        {shown.map((a) => {
          const pct = a.recipients
            ? Math.round((a.reads / a.recipients) * 100)
            : 0
          return (
            <Card
              key={a.id}
              className={cn("gap-3 p-5", a.pinned && "ring-1 ring-wave-400/60")}
            >
              <div className="flex flex-wrap items-start gap-2">
                {a.pinned && (
                  <Pin
                    className="mt-1 size-4 text-ocean-500"
                    aria-label="Pinned"
                  />
                )}
                <h3 className="min-w-0 flex-1 font-semibold">{a.title}</h3>
                <StatusBadge
                  status={a.status}
                  tone={
                    a.status === "Sent"
                      ? "success"
                      : a.status === "Scheduled"
                        ? "info"
                        : "neutral"
                  }
                />
              </div>
              <p className="line-clamp-2 text-sm text-muted-foreground">
                {a.body}
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
                <span>{a.author}</span>
                <span className="rounded-full bg-muted px-2 py-0.5 font-medium text-foreground">
                  {a.audienceName}
                </span>
                <span>{a.channels.join(" · ")}</span>
                <span className="inline-flex items-center gap-1">
                  <CalendarClock className="size-3" />
                  {a.status === "Scheduled" ? "Sends " : ""}
                  {formatDate(a.sendAt.slice(0, 10), {
                    day: "numeric",
                    month: "short",
                  })}{" "}
                  {a.status === "Scheduled" && a.sendAt.slice(11)}
                </span>
                {(canEditAll || a.authorId === me) && (
                  <span className="ml-auto inline-flex items-center gap-3">
                    {a.status === "Sent" && (
                      <button
                        type="button"
                        onClick={() => openReceipts(a)}
                        className="inline-flex items-center gap-2 font-medium text-ocean-500 hover:underline dark:text-wave-400"
                      >
                        <Progress value={pct} className="w-20" />
                        <Eye className="size-3.5" /> {a.reads}/{a.recipients}{" "}
                        read
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setEdits((n) => n + 1)
                        setEditing(a)
                        setComposing(true)
                      }}
                      className="inline-flex items-center gap-1 font-medium text-ocean-500 hover:underline dark:text-wave-400"
                    >
                      <Pencil className="size-3.5" /> Edit
                    </button>
                    <DeleteButton
                      what={a.status === "Draft" ? "draft" : "announcement"}
                      note={
                        a.status === "Sent"
                          ? "It disappears from everyone's portal. Emails already sent can't be called back."
                          : "This can't be undone."
                      }
                      name={a.title}
                      size="icon"
                      remove={() => deleteAnnouncement({ id: a.id })}
                    />
                  </span>
                )}
              </div>
            </Card>
          )
        })}
      </div>

      <ComposeSheet
        key={editing ? `${editing.id}-${edits}` : "new"}
        open={composing}
        onOpenChange={setComposing}
        audiences={audiences}
        batchOnly={batchOnly}
        editing={editing}
        now={now}
      />

      <Sheet open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <SheetContent className="w-full gap-0 sm:max-w-md">
          {viewing && (
            <>
              <SheetHeader className="border-b">
                <SheetTitle>Read receipts</SheetTitle>
                <SheetDescription>
                  {viewing.title} · {viewing.reads} of {viewing.recipients} have
                  read it
                </SheetDescription>
              </SheetHeader>
              <ul className="flex-1 divide-y overflow-y-auto">
                {receipts === null && (
                  <li className="px-4 py-3 text-sm text-muted-foreground">
                    Loading…
                  </li>
                )}
                {receipts?.length === 0 && (
                  <li className="px-4 py-3 text-sm text-muted-foreground">
                    No one received this announcement.
                  </li>
                )}
                {(receipts ?? []).map((r) => (
                  <li
                    key={r.id}
                    className="flex items-center gap-3 px-4 py-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <PersonCell name={r.name} sub={r.sub} />
                    </div>
                    {r.readAt ? (
                      <span className="text-xs text-success">
                        Read{" "}
                        {formatDate(r.readAt.slice(0, 10), {
                          day: "numeric",
                          month: "short",
                        })}{" "}
                        {r.readAt.slice(11)}
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        Not yet
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
        </SheetContent>
      </Sheet>
    </>
  )
}

function ComposeSheet({
  open,
  onOpenChange,
  audiences,
  batchOnly,
  editing,
  now,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  audiences: AudienceOptions
  batchOnly?: boolean
  editing: Announcement | null
  now: string
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  /** Already out: only its words and the pin can change. */
  const sent = editing?.status === "Sent"
  const [title, setTitle] = useState(editing?.title ?? "")
  const [body, setBody] = useState(editing?.body ?? "")
  const [kind, setKind] = useState<Audience["kind"]>(
    editing?.audience.kind ?? (batchOnly ? "Batch" : "Everyone"),
  )
  const [value, setValue] = useState<string | null>(
    editing && editing.audience.kind !== "Everyone"
      ? editing.audience.value
      : null,
  )
  const [picked, setPicked] = useState<Channel[]>(
    editing?.channels ?? ["Portal", "Email"],
  )
  const [pinned, setPinned] = useState(editing?.pinned ?? false)
  const [later, setLater] = useState(editing?.status === "Scheduled")
  const [sendAt, setSendAt] = useState(
    editing?.status === "Scheduled" ? editing.sendAt.replace(" ", "T") : now,
  )

  const kinds = (
    batchOnly ? ["Batch"] : ["Everyone", "Role", "Course", "Batch"]
  ) as Audience["kind"][]
  const values: { id: string; name: string }[] =
    kind === "Role"
      ? audiences.roles.map((r) => ({ id: r, name: r }))
      : kind === "Course"
        ? audiences.courses
        : kind === "Batch"
          ? audiences.batches
          : []
  const valid =
    title.trim().length >= 3 &&
    body.trim().length >= 10 &&
    (kind === "Everyone" || !!value) &&
    picked.length > 0

  function save(send: boolean) {
    const audience = (
      kind === "Everyone" ? { kind } : { kind, value: value! }
    ) as Audience
    startTransition(async () => {
      const r = await saveAnnouncement({
        id: editing?.id,
        title: title.trim(),
        body: body.trim(),
        audience,
        channels: picked,
        pinned,
        sendAt: send && later ? sendAt : undefined,
        send,
      })
      if (!r.ok) {
        toast.error(r.error)
        return
      }
      toast.success(
        sent
          ? "Announcement changed"
          : r.data.status === "Sent"
            ? "Announcement sent"
            : r.data.status === "Scheduled"
              ? "Announcement scheduled"
              : "Draft saved",
      )
      setTitle("")
      setBody("")
      setPinned(false)
      setLater(false)
      onOpenChange(false)
      router.refresh()
    })
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 sm:max-w-lg">
        <SheetHeader className="border-b">
          <SheetTitle>
            {editing ? "Edit announcement" : "New announcement"}
          </SheetTitle>
          <SheetDescription>
            {sent
              ? `Already sent to ${editing.audienceName}. The new words show in the portal; nobody is told again.`
              : "Shows in the portal and goes out on the channels you pick."}
          </SheetDescription>
        </SheetHeader>
        <div className="grid flex-1 content-start gap-4 overflow-y-auto p-4">
          <Field>
            <FieldLabel htmlFor="an-title">Title</FieldLabel>
            <Input
              id="an-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="an-body">Message</FieldLabel>
            <Textarea
              id="an-body"
              rows={6}
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
          </Field>
          {!sent && (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="an-kind">Send to</FieldLabel>
                  <Select
                    value={kind}
                    items={kinds.map((k) => ({ value: k, label: k }))}
                    onValueChange={(v) => {
                      if (v) {
                        setKind(v as Audience["kind"])
                        setValue(null)
                      }
                    }}
                  >
                    <SelectTrigger id="an-kind" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {kinds.map((k) => (
                        <SelectItem key={k} value={k}>
                          {k}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                {kind !== "Everyone" && (
                  <Field>
                    <FieldLabel htmlFor="an-value">{kind}</FieldLabel>
                    <Select
                      value={value}
                      items={values.map((v) => ({
                        value: v.id,
                        label: v.name,
                      }))}
                      onValueChange={setValue}
                    >
                      <SelectTrigger id="an-value" className="w-full">
                        <SelectValue
                          placeholder={`Select ${kind.toLowerCase()}`}
                        />
                      </SelectTrigger>
                      <SelectContent>
                        {values.map((v) => (
                          <SelectItem key={v.id} value={v.id}>
                            {v.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                )}
              </div>
              <fieldset className="grid gap-2">
                <legend className="mb-1 text-sm font-medium">Channels</legend>
                <div className="grid grid-cols-2 gap-2">
                  {channels.map((c) => (
                    <label
                      key={c.value}
                      className={cn(
                        "flex items-center gap-2 rounded-lg border p-2.5 text-sm",
                        c.later && "opacity-60",
                      )}
                    >
                      <Checkbox
                        checked={picked.includes(c.value)}
                        disabled={c.later || c.value === "Portal"}
                        onCheckedChange={(on) =>
                          setPicked((p) =>
                            on
                              ? [...p, c.value]
                              : p.filter((x) => x !== c.value),
                          )
                        }
                      />
                      {c.value}
                      {c.later && (
                        <span className="ml-auto text-[10px] text-muted-foreground">
                          coming later
                        </span>
                      )}
                    </label>
                  ))}
                </div>
              </fieldset>
            </>
          )}
          <label className="flex items-center justify-between gap-3 rounded-lg border p-3 text-sm">
            <span>
              <span className="flex items-center gap-1.5 font-medium">
                <Pin className="size-3.5" /> Pin to the top
              </span>
              <span className="text-xs text-muted-foreground">
                Stays above other announcements until unpinned.
              </span>
            </span>
            <Switch checked={pinned} onCheckedChange={setPinned} />
          </label>
          {!sent && (
            <Field orientation="horizontal">
              <div className="flex-1">
                <FieldLabel htmlFor="an-later">Schedule for later</FieldLabel>
                <FieldDescription>
                  Sends automatically at the chosen time.
                </FieldDescription>
              </div>
              <Switch
                id="an-later"
                checked={later}
                onCheckedChange={setLater}
              />
            </Field>
          )}
          {later && (
            <Input
              type="datetime-local"
              aria-label="Send date and time"
              min={now}
              value={sendAt}
              onChange={(e) => setSendAt(e.target.value)}
            />
          )}
        </div>
        <SheetFooter className="flex-row justify-end border-t">
          {sent ? (
            <Button disabled={pending || !valid} onClick={() => save(true)}>
              Save changes
            </Button>
          ) : (
            <>
              <Button
                variant="outline"
                disabled={pending || title.trim().length < 3}
                onClick={() => save(false)}
              >
                Save draft
              </Button>
              <Button
                disabled={pending || !valid || (later && sendAt <= now)}
                onClick={() => save(true)}
              >
                {later ? <CalendarClock /> : <Send />}{" "}
                {later ? "Schedule" : "Send now"}
              </Button>
            </>
          )}
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
