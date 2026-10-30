"use client"

import { useState } from "react"
import { CalendarClock, Eye, Megaphone, Pin, Send } from "lucide-react"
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
import type { Announcement, Audience, Channel } from "@/lib/mock/communication"
import { TODAY, formatDate } from "@/lib/time"
import { cn } from "@/lib/utils"

export type Receipt = {
  id: string
  name: string
  sub: string
  readAt: string | null
}

type AudienceOptions = { roles: string[]; courses: string[]; batches: string[] }

type AnnouncementsManagerProps = {
  initial: Announcement[]
  receipts: Record<string, Receipt[]>
  audiences: AudienceOptions
  author: string
  /** Trainers post only to their own batches. */
  batchOnly?: boolean
}

const channels: { value: Channel; later?: boolean }[] = [
  { value: "Portal" },
  { value: "Email" },
  { value: "WhatsApp", later: true },
  { value: "SMS", later: true },
]

const audienceLabel = (a: Audience) =>
  a.kind === "Everyone" ? "Everyone" : a.value

export function AnnouncementsManager({
  initial,
  receipts,
  audiences,
  author,
  batchOnly,
}: AnnouncementsManagerProps) {
  const [list, setList] = useState(initial)
  const [filter, setFilter] = useState("all")
  const [composing, setComposing] = useState(false)
  const [viewing, setViewing] = useState<Announcement | null>(null)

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
        <Button className="sm:ml-auto" onClick={() => setComposing(true)}>
          <Megaphone /> New announcement
        </Button>
      </div>

      {!shown.length && (
        <EmptyState icon={Megaphone} title="No announcements here" />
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
                  {audienceLabel(a.audience)}
                </span>
                <span>{a.channels.join(" · ")}</span>
                <span className="inline-flex items-center gap-1">
                  <CalendarClock className="size-3" />
                  {a.status === "Scheduled" ? "Sends " : ""}
                  {formatDate(a.sendAt, { day: "numeric", month: "short" })}
                </span>
                {a.status === "Sent" && (
                  <button
                    type="button"
                    onClick={() => setViewing(a)}
                    className="ml-auto inline-flex items-center gap-2 font-medium text-ocean-500 hover:underline dark:text-wave-400"
                  >
                    <Progress value={pct} className="w-20" />
                    <Eye className="size-3.5" /> {a.reads}/{a.recipients} read
                  </button>
                )}
              </div>
            </Card>
          )
        })}
      </div>

      <ComposeSheet
        open={composing}
        onOpenChange={setComposing}
        audiences={audiences}
        batchOnly={batchOnly}
        onSave={(a) => {
          setList((l) => [{ ...a, author }, ...l])
          toast.success(
            a.status === "Sent"
              ? "Announcement sent"
              : a.status === "Scheduled"
                ? "Announcement scheduled"
                : "Draft saved",
            {
              description:
                a.status === "Sent"
                  ? `Delivered by ${a.channels.join(" and ")}. (Demo)`
                  : undefined,
            },
          )
        }}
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
                {(receipts[viewing.id] ?? []).map((r) => (
                  <li
                    key={r.id}
                    className="flex items-center gap-3 px-4 py-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <PersonCell name={r.name} sub={r.sub} />
                    </div>
                    {r.readAt ? (
                      <span className="text-xs text-success">
                        Read {r.readAt.slice(5)}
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
  onSave,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  audiences: AudienceOptions
  batchOnly?: boolean
  onSave: (a: Announcement) => void
}) {
  const [title, setTitle] = useState("")
  const [body, setBody] = useState("")
  const [kind, setKind] = useState<Audience["kind"]>(
    batchOnly ? "Batch" : "Everyone",
  )
  const [value, setValue] = useState<string | null>(null)
  const [picked, setPicked] = useState<Channel[]>(["Portal", "Email"])
  const [pinned, setPinned] = useState(false)
  const [later, setLater] = useState(false)
  const [sendAt, setSendAt] = useState(TODAY)

  const kinds = (
    batchOnly ? ["Batch"] : ["Everyone", "Role", "Course", "Batch"]
  ) as Audience["kind"][]
  const values =
    kind === "Role"
      ? audiences.roles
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

  function save(status: Announcement["status"]) {
    const audience = (
      kind === "Everyone" ? { kind } : { kind, value: value! }
    ) as Audience
    onSave({
      id: `an-new-${Math.round(performance.now())}`,
      title: title.trim(),
      body: body.trim(),
      author: "",
      audience,
      channels: picked,
      pinned,
      status,
      sendAt: status === "Scheduled" ? sendAt : TODAY,
      recipients: 0,
      reads: 0,
    })
    setTitle("")
    setBody("")
    setPinned(false)
    setLater(false)
    onOpenChange(false)
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 sm:max-w-lg">
        <SheetHeader className="border-b">
          <SheetTitle>New announcement</SheetTitle>
          <SheetDescription>
            Shows in the portal and goes out on the channels you pick.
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
                  items={values.map((v) => ({ value: v, label: v }))}
                  onValueChange={setValue}
                >
                  <SelectTrigger id="an-value" className="w-full">
                    <SelectValue placeholder={`Select ${kind.toLowerCase()}`} />
                  </SelectTrigger>
                  <SelectContent>
                    {values.map((v) => (
                      <SelectItem key={v} value={v}>
                        {v}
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
                        on ? [...p, c.value] : p.filter((x) => x !== c.value),
                      )
                    }
                  />
                  {c.value}
                  {c.later && (
                    <span className="ml-auto text-[10px] text-muted-foreground">
                      later phase
                    </span>
                  )}
                </label>
              ))}
            </div>
          </fieldset>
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
          <Field orientation="horizontal">
            <div className="flex-1">
              <FieldLabel htmlFor="an-later">Schedule for later</FieldLabel>
              <FieldDescription>
                Sends automatically on the chosen date.
              </FieldDescription>
            </div>
            <Switch id="an-later" checked={later} onCheckedChange={setLater} />
          </Field>
          {later && (
            <Input
              type="date"
              aria-label="Send date"
              min={TODAY}
              value={sendAt}
              onChange={(e) => setSendAt(e.target.value)}
            />
          )}
        </div>
        <SheetFooter className="flex-row justify-end border-t">
          <Button
            variant="outline"
            disabled={title.trim().length < 3}
            onClick={() => save("Draft")}
          >
            Save draft
          </Button>
          <Button
            disabled={!valid || (later && sendAt <= TODAY)}
            onClick={() => save(later ? "Scheduled" : "Sent")}
          >
            {later ? <CalendarClock /> : <Send />}{" "}
            {later ? "Schedule" : "Send now"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
