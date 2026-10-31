"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Megaphone, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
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
import { EmptyState } from "@/components/shared/empty-state"
import { StatusBadge, type StatusTone } from "@/components/shared/status-badge"
import type { ReleaseNote } from "@/lib/mock/platform"
import { plans } from "@/lib/modules"
import { TODAY } from "@/lib/time"

const audiences = [
  { value: "All", label: "All institutes" },
  ...plans.map((p) => ({ value: p.id, label: `${p.name} plan` })),
]
const kinds: ReleaseNote["kind"][] = ["Release", "Maintenance", "Notice"]

const statusTone: Record<ReleaseNote["status"], StatusTone> = {
  Sent: "success",
  Scheduled: "info",
  Draft: "neutral",
}

const audienceLabel = (a: ReleaseNote["audience"]) =>
  audiences.find((x) => x.value === a)?.label ?? a

/** Notices from the product team to institute admins: releases, maintenance. */
export function AnnouncementsManager({
  notes: initial,
}: {
  notes: ReleaseNote[]
}) {
  const [notes, setNotes] = useState(initial)
  return (
    <>
      <div className="mb-4 flex justify-end">
        <ComposeDialog
          nextId={`RN-${String(notes.length + 13).padStart(3, "0")}`}
          onCreate={(n) => setNotes((list) => [n, ...list])}
        />
      </div>
      {notes.length ? (
        <div className="grid gap-3">
          {notes.map((n) => (
            <Card key={n.id} className="gap-0 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-medium">{n.title}</p>
                <StatusBadge status={n.status} tone={statusTone[n.status]} />
                <StatusBadge status={n.kind} tone="neutral" />
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{n.body}</p>
              <p className="mt-2 text-xs text-muted-foreground">
                {audienceLabel(n.audience)} · {n.at}
              </p>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={Megaphone}
          title="No announcements yet"
          description="Tell institutes about releases and maintenance."
        />
      )}
    </>
  )
}

function ComposeDialog({
  nextId,
  onCreate,
}: {
  nextId: string
  onCreate: (note: ReleaseNote) => void
}) {
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState("")
  const [body, setBody] = useState("")
  const [audience, setAudience] = useState<ReleaseNote["audience"]>("All")
  const [kind, setKind] = useState<ReleaseNote["kind"]>("Release")
  const [when, setWhen] = useState("")
  const valid = title.trim().length >= 5 && body.trim().length >= 10

  function save(status: ReleaseNote["status"]) {
    onCreate({
      id: nextId,
      title: title.trim(),
      body: body.trim(),
      audience,
      kind,
      status,
      at:
        status === "Scheduled" && when
          ? when.replace("T", " ")
          : `${TODAY} 10:00`,
    })
    toast.success(
      status === "Sent"
        ? "Announcement sent"
        : status === "Scheduled"
          ? "Announcement scheduled"
          : "Draft saved",
      { description: `${audienceLabel(audience)}. (Demo)` },
    )
    setOpen(false)
    setTitle("")
    setBody("")
    setWhen("")
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <Plus /> New announcement
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>New announcement</DialogTitle>
          <DialogDescription>
            Shown to institute admins in their portal and sent by email.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field className="sm:col-span-2">
            <FieldLabel htmlFor="an-title">Title</FieldLabel>
            <Input
              id="an-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </Field>
          <Field className="sm:col-span-2">
            <FieldLabel htmlFor="an-body">Message</FieldLabel>
            <Textarea
              id="an-body"
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="an-audience">Audience</FieldLabel>
            <Select
              value={audience}
              items={audiences}
              onValueChange={(v) =>
                v && setAudience(v as ReleaseNote["audience"])
              }
            >
              <SelectTrigger id="an-audience" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {audiences.map((a) => (
                  <SelectItem key={a.value} value={a.value}>
                    {a.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="an-kind">Kind</FieldLabel>
            <Select
              value={kind}
              items={kinds.map((k) => ({ value: k, label: k }))}
              onValueChange={(v) => v && setKind(v as ReleaseNote["kind"])}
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
          <Field className="sm:col-span-2">
            <FieldLabel htmlFor="an-when">Schedule for (optional)</FieldLabel>
            <Input
              id="an-when"
              type="datetime-local"
              value={when}
              onChange={(e) => setWhen(e.target.value)}
            />
          </Field>
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            disabled={!valid}
            onClick={() => save("Draft")}
          >
            Save draft
          </Button>
          {when ? (
            <Button disabled={!valid} onClick={() => save("Scheduled")}>
              Schedule
            </Button>
          ) : (
            <Button disabled={!valid} onClick={() => save("Sent")}>
              Send now
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
