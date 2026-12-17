"use client"

import { useRef, useState, useTransition } from "react"
import {
  FileText,
  Mail,
  MessageCircle,
  Plus,
  Save,
  Smartphone,
  type LucideIcon,
} from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { DeleteButton } from "@/components/shared/delete-button"
import { EmptyState } from "@/components/shared/empty-state"
import {
  fillTemplate,
  templateVariables,
  variableGroups,
  variablesIn,
  type Template,
} from "@/lib/comms-rules"
import { cn } from "@/lib/utils"
import { deleteTemplate, saveTemplate } from "@/server/modules/comms/actions"

type Channel = Template["channel"]

const channels: { id: Channel; icon: LucideIcon; hint: string }[] = [
  { id: "Email", icon: Mail, hint: "Subject and a longer message." },
  { id: "SMS", icon: Smartphone, hint: "Short text, 160 characters a part." },
  { id: "WhatsApp", icon: MessageCircle, hint: "A short chat message." },
]
const channelIcon = Object.fromEntries(
  channels.map((c) => [c.id, c.icon]),
) as Record<Channel, LucideIcon>

const NEW = "new"
const starter: Record<Channel, Pick<Template, "subject" | "body">> = {
  Email: {
    subject: "Fee reminder for {{student_name}}",
    body: "Dear {{student_name}},\n\nThis is a reminder that {{amount}} for {{course_name}} is due on {{due_date}}.\n\nThank you.",
  },
  SMS: {
    body: "Dear {{student_name}}, {{amount}} is due on {{due_date}}. Thank you.",
  },
  WhatsApp: {
    body: "Assalam o Alaikum {{student_name}}, a reminder that {{amount}} is due on {{due_date}}. Thank you!",
  },
}
const blank = (): Template => ({
  id: NEW,
  name: "",
  channel: "Email",
  ...starter.Email,
  variables: templateVariables,
})

/** Email, SMS and WhatsApp wording with fill-in fields and a live preview. */
export function TemplatesEditor({
  initial,
  sample,
}: {
  initial: Template[]
  sample: Record<string, string>
}) {
  // `saved` is what the server has; `templates` adds the open edits.
  const [saved, setSaved] = useState(initial)
  const [templates, setTemplates] = useState(initial)
  const [currentId, setCurrentId] = useState(initial[0]?.id ?? null)
  const [dirty, setDirty] = useState(false)
  const [pending, startTransition] = useTransition()
  const bodyRef = useRef<HTMLTextAreaElement>(null)
  const t = templates.find((x) => x.id === currentId)

  const leave = () =>
    !dirty || window.confirm("Leave without saving your changes?")

  function open(id: string) {
    if (id === currentId || !leave()) return
    setTemplates(saved)
    setCurrentId(id)
    setDirty(false)
  }

  function addNew() {
    if (currentId === NEW || !leave()) return
    setTemplates([...saved, blank()])
    setCurrentId(NEW)
    setDirty(true)
  }

  if (!t)
    return (
      <EmptyState
        icon={FileText}
        title="No templates yet"
        description="Write your own wording for fee reminders, welcome messages and other automatic messages."
        action={
          <Button onClick={addNew}>
            <Plus /> New template
          </Button>
        }
      />
    )

  const current: Template = t

  function patch(p: Partial<Template>) {
    setTemplates((all) =>
      all.map((x) => (x.id === currentId ? { ...x, ...p } : x)),
    )
    setDirty(true)
  }

  function save() {
    startTransition(async () => {
      const r = await saveTemplate({
        id: current.id === NEW ? undefined : current.id,
        name: current.name,
        channel: current.channel,
        subject: current.channel === "Email" ? current.subject : undefined,
        body: current.body,
      })
      if (!r.ok) {
        toast.error(Object.values(r.fieldErrors ?? {})[0]?.[0] ?? r.error)
        return
      }
      const next = templates.map((x) =>
        x.id === current.id ? { ...x, id: r.data.id } : x,
      )
      setTemplates(next)
      setSaved(next)
      setCurrentId(r.data.id)
      setDirty(false)
      toast.success("Template saved", {
        description:
          "Choose it under Notifications › Automatic notifications to use it.",
      })
    })
  }

  function insert(variable: string) {
    const el = bodyRef.current
    const token = `{{${variable}}}`
    const start = el?.selectionStart ?? current.body.length
    const end = el?.selectionEnd ?? current.body.length
    patch({
      body: current.body.slice(0, start) + token + current.body.slice(end),
    })
    requestAnimationFrame(() => {
      el?.focus()
      el?.setSelectionRange(start + token.length, start + token.length)
    })
  }

  const unknown = variablesIn(`${t.subject ?? ""}\n${t.body}`).filter(
    (v) => !templateVariables.includes(v),
  )
  const preview = fillTemplate(t.body, sample)
  const smsParts = Math.max(1, Math.ceil(preview.length / 160))
  const isNew = t.id === NEW

  return (
    <div className="grid gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
      {/* Template list */}
      <Card className="h-fit gap-1 p-2">
        <Button className="mb-1 w-full" onClick={addNew} disabled={isNew}>
          <Plus /> New template
        </Button>
        {templates.map((x) => {
          const Icon = channelIcon[x.channel]
          const active = x.id === currentId
          return (
            <button
              key={x.id}
              type="button"
              onClick={() => open(x.id)}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-muted",
                active && "bg-wave-100 hover:bg-wave-100 dark:bg-wave-400/15",
              )}
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-md bg-background text-muted-foreground ring-1 ring-border">
                <Icon className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">
                  {x.name || "Untitled template"}
                </span>
                <span className="text-xs text-muted-foreground">
                  {x.channel}
                  {active && dirty && " · unsaved"}
                </span>
              </span>
            </button>
          )
        })}
      </Card>

      <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        {/* Editor */}
        <Card>
          <CardContent className="grid gap-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-semibold">
                  {isNew ? "New template" : "Edit template"}
                </h2>
                <p className="text-sm text-muted-foreground">
                  Write it once; details such as the student&apos;s name are
                  filled in for each person.
                </p>
              </div>
              {!isNew && (
                <DeleteButton
                  what="template"
                  name={t.name}
                  size="sm"
                  remove={async () => {
                    const r = await deleteTemplate({ id: current.id })
                    if (r.ok) {
                      const rest = saved.filter((x) => x.id !== current.id)
                      setTemplates(rest)
                      setSaved(rest)
                      setCurrentId(rest[0]?.id ?? null)
                      setDirty(false)
                    }
                    return r
                  }}
                />
              )}
            </div>

            <Field>
              <FieldLabel htmlFor="tp-name">Template name</FieldLabel>
              <Input
                id="tp-name"
                placeholder="e.g. Fee reminder"
                value={t.name}
                onChange={(e) => patch({ name: e.target.value })}
              />
              <FieldDescription>Only staff see this name.</FieldDescription>
            </Field>

            <Field>
              <FieldLabel>Send by</FieldLabel>
              <div className="grid gap-2 sm:grid-cols-3">
                {channels.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    disabled={!isNew}
                    aria-pressed={t.channel === c.id}
                    onClick={() =>
                      patch({
                        channel: c.id,
                        ...(current.body === starter[current.channel].body
                          ? starter[c.id]
                          : {}),
                      })
                    }
                    className={cn(
                      "flex items-start gap-2.5 rounded-lg border p-3 text-left transition-colors enabled:hover:bg-muted/60 disabled:cursor-not-allowed",
                      t.channel === c.id
                        ? "border-primary ring-1 ring-primary"
                        : "disabled:opacity-50",
                    )}
                  >
                    <c.icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                    <span>
                      <span className="block text-sm font-medium">{c.id}</span>
                      <span className="block text-xs text-muted-foreground">
                        {c.hint}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
              {!isNew && (
                <FieldDescription>
                  To send another way, make a new template.
                </FieldDescription>
              )}
            </Field>

            {t.channel === "Email" && (
              <Field>
                <FieldLabel htmlFor="tp-subject">Subject</FieldLabel>
                <Input
                  id="tp-subject"
                  value={t.subject ?? ""}
                  onChange={(e) => patch({ subject: e.target.value })}
                />
              </Field>
            )}

            <Field>
              <FieldLabel htmlFor="tp-body">Message</FieldLabel>
              <Textarea
                id="tp-body"
                ref={bodyRef}
                rows={8}
                value={t.body}
                onChange={(e) => patch({ body: e.target.value })}
                className="leading-relaxed"
              />
              {unknown.length > 0 ? (
                <FieldDescription className="text-destructive">
                  Remove {unknown.map((v) => `{{${v}}}`).join(", ")}: it is not
                  a detail the system knows.
                </FieldDescription>
              ) : (
                t.channel === "SMS" && (
                  <FieldDescription
                    className={cn(smsParts > 1 && "text-warning")}
                  >
                    {preview.length} characters · {smsParts} SMS part
                    {smsParts > 1 ? "s" : ""}
                  </FieldDescription>
                )
              )}
            </Field>

            <div className="grid gap-3 rounded-lg border bg-muted/30 p-3">
              <p className="text-sm font-medium">
                Add a detail{" "}
                <span className="font-normal text-muted-foreground">
                  — click to put it where the cursor is
                </span>
              </p>
              {variableGroups.map((g) => (
                <div key={g.title} className="grid gap-1.5">
                  <p className="text-xs text-muted-foreground">{g.title}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {g.variables.map((v) => (
                      <button
                        key={v.key}
                        type="button"
                        onClick={() => insert(v.key)}
                        title={`Adds {{${v.key}}}, e.g. ${sample[v.key]}`}
                        className="rounded-full border bg-background px-2.5 py-1 text-xs font-medium text-ocean-700 transition-colors hover:border-primary hover:bg-wave-50 dark:text-wave-400 dark:hover:bg-wave-400/10"
                      >
                        + {v.label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end gap-3 border-t pt-4">
              {dirty && (
                <span className="text-sm text-muted-foreground">
                  Unsaved changes
                </span>
              )}
              <Button
                disabled={!dirty || pending || unknown.length > 0}
                onClick={save}
              >
                <Save /> {pending ? "Saving…" : "Save template"}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Preview */}
        <Card className="h-fit xl:sticky xl:top-20">
          <CardContent className="grid gap-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold">Preview</p>
              <Badge variant="secondary">Sample student</Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              How {sample.student_name} would see it.
            </p>
            {t.channel === "Email" ? (
              <div className="overflow-hidden rounded-xl border bg-background">
                <div className="grid gap-0.5 border-b bg-muted/40 px-4 py-2.5 text-sm">
                  <span className="text-xs text-muted-foreground">Subject</span>
                  <span className="font-medium">
                    {fillTemplate(t.subject ?? "", sample) || "—"}
                  </span>
                </div>
                <p className="min-h-24 px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap">
                  {preview || "Your message shows here."}
                </p>
              </div>
            ) : (
              <div className="rounded-xl bg-muted/40 p-3">
                <div
                  className={cn(
                    "max-w-[90%] rounded-2xl rounded-bl-md px-3.5 py-2 text-sm leading-relaxed whitespace-pre-wrap shadow-xs",
                    t.channel === "WhatsApp"
                      ? "bg-emerald-100 text-emerald-950 dark:bg-emerald-400/15 dark:text-emerald-100"
                      : "bg-background",
                  )}
                >
                  {preview || "Your message shows here."}
                </div>
              </div>
            )}
            {t.channel !== "Email" && (
              <p className="text-xs text-muted-foreground">
                {t.channel} messages go out once the {t.channel} service is
                connected; until then the portal notification is sent.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
