"use client"

import { useRef, useState, useTransition } from "react"
import {
  FileText,
  Mail,
  MessageCircle,
  Plus,
  Save,
  Smartphone,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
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
import {
  fillTemplate,
  templateVariables,
  variablesIn,
  type Template,
} from "@/lib/comms-rules"
import { cn } from "@/lib/utils"
import { saveTemplate } from "@/server/modules/comms/actions"

const channelIcon = { Email: Mail, SMS: Smartphone, WhatsApp: MessageCircle }

const fill = fillTemplate
const NEW = "new"
const channelItems = (["Email", "SMS", "WhatsApp"] as const).map((c) => ({
  value: c,
  label: c,
}))
const blank = (): Template => ({
  id: NEW,
  name: "",
  channel: "Email",
  subject: "",
  body: "",
  variables: templateVariables,
})

/** Email, SMS and WhatsApp templates with {{variables}} and a live preview. */
export function TemplatesEditor({
  initial,
  sample,
}: {
  initial: Template[]
  sample: Record<string, string>
}) {
  const [templates, setTemplates] = useState(initial)
  const [currentId, setCurrentId] = useState(initial[0]?.id ?? null)
  const [dirty, setDirty] = useState(false)
  const [pending, startTransition] = useTransition()
  const bodyRef = useRef<HTMLTextAreaElement>(null)
  const t = templates.find((x) => x.id === currentId)

  function addNew() {
    setTemplates((all) => [...all.filter((x) => x.id !== NEW), blank()])
    setCurrentId(NEW)
    setDirty(true)
  }

  if (!t)
    return (
      <EmptyState
        icon={FileText}
        title="No templates yet"
        description="Add wording for automatic emails, SMS and WhatsApp messages."
        action={
          <Button onClick={addNew}>
            <Plus /> New template
          </Button>
        }
      />
    )

  function save(current: Template) {
    startTransition(async () => {
      const r = await saveTemplate({
        id: current.id === NEW ? undefined : current.id,
        name: current.name,
        channel: current.channel,
        subject: current.channel === "Email" ? current.subject : undefined,
        body: current.body,
      })
      if (!r.ok) {
        toast.error(r.error, {
          description: Object.values(r.fieldErrors ?? {})
            .flat()
            .join(" "),
        })
        return
      }
      setTemplates((all) =>
        all.map((x) =>
          x.id === current.id
            ? { ...x, id: r.data.id, variables: templateVariables }
            : x,
        ),
      )
      setCurrentId(r.data.id)
      setDirty(false)
      toast.success("Template saved", {
        description: "Pick it for an automatic notification to use it.",
      })
    })
  }

  function patch(p: Partial<Template>) {
    setTemplates((all) =>
      all.map((x) => (x.id === currentId ? { ...x, ...p } : x)),
    )
    setDirty(true)
  }

  const current: Template = t

  function insert(variable: string) {
    const t = current
    const el = bodyRef.current
    const token = `{{${variable}}}`
    const start = el?.selectionStart ?? t.body.length
    const end = el?.selectionEnd ?? t.body.length
    patch({ body: t.body.slice(0, start) + token + t.body.slice(end) })
    requestAnimationFrame(() => {
      el?.focus()
      el?.setSelectionRange(start + token.length, start + token.length)
    })
  }

  const unknown = variablesIn(`${t.subject ?? ""}
${t.body}`).filter((v) => !templateVariables.includes(v))
  const preview = fill(t.body, sample)
  const smsParts = Math.ceil(preview.length / 160)

  return (
    <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
      <Card className="h-fit gap-0 p-2">
        <Button
          variant="ghost"
          size="sm"
          className="mb-1 justify-start"
          onClick={addNew}
        >
          <Plus /> New template
        </Button>
        {templates.map((x) => {
          const Icon = channelIcon[x.channel]
          return (
            <button
              key={x.id}
              type="button"
              onClick={() => {
                setCurrentId(x.id)
                setDirty(false)
              }}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-muted",
                x.id === currentId && "bg-wave-100 dark:bg-wave-400/15",
              )}
            >
              <Icon className="size-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">
                  {x.name || "New template"}
                </span>
                <span className="text-xs text-muted-foreground">
                  {x.channel}
                </span>
              </span>
            </button>
          )
        })}
      </Card>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardContent className="grid gap-4">
            <Field>
              <FieldLabel htmlFor="tp-name">Name</FieldLabel>
              <Input
                id="tp-name"
                value={t.name}
                onChange={(e) => patch({ name: e.target.value })}
              />
            </Field>
            {t.id === NEW && (
              <Field>
                <FieldLabel htmlFor="tp-channel">Channel</FieldLabel>
                <Select
                  value={t.channel}
                  items={channelItems}
                  onValueChange={(v) =>
                    v && patch({ channel: v as Template["channel"] })
                  }
                >
                  <SelectTrigger id="tp-channel">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {channelItems.map((c) => (
                      <SelectItem key={c.value} value={c.value}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            )}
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
                rows={9}
                value={t.body}
                onChange={(e) => patch({ body: e.target.value })}
                className="font-mono text-xs"
              />
              {unknown.length > 0 ? (
                <FieldDescription className="text-destructive">
                  Unknown variable: {unknown.join(", ")}
                </FieldDescription>
              ) : (
                <FieldDescription>
                  Click a variable to insert it at the cursor.
                </FieldDescription>
              )}
            </Field>
            <div className="flex flex-wrap gap-1.5">
              {templateVariables.map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => insert(v)}
                  className="rounded-md bg-muted px-2 py-1 font-mono text-[11px] hover:bg-wave-100 dark:hover:bg-wave-400/15"
                >
                  {`{{${v}}}`}
                </button>
              ))}
            </div>
            <Button
              className="justify-self-end"
              disabled={!dirty || pending || unknown.length > 0}
              onClick={() => save(t)}
            >
              <Save /> Save template
            </Button>
          </CardContent>
        </Card>

        <Card className="h-fit">
          <CardContent className="grid gap-3">
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Preview with sample data
            </p>
            {t.channel === "Email" ? (
              <div className="rounded-xl border">
                <div className="border-b bg-muted/40 px-4 py-2 text-sm">
                  <span className="text-muted-foreground">Subject: </span>
                  <span className="font-medium">
                    {fill(t.subject ?? "", sample)}
                  </span>
                </div>
                <p className="px-4 py-3 text-sm whitespace-pre-wrap">
                  {preview}
                </p>
              </div>
            ) : (
              <div
                className={cn(
                  "max-w-xs rounded-2xl rounded-bl-md px-3.5 py-2 text-sm whitespace-pre-wrap",
                  t.channel === "WhatsApp"
                    ? "bg-emerald-100 text-emerald-950 dark:bg-emerald-400/15 dark:text-emerald-100"
                    : "bg-muted",
                )}
              >
                {preview}
              </div>
            )}
            {t.channel === "SMS" && (
              <p
                className={cn(
                  "text-xs",
                  smsParts > 1 ? "text-warning" : "text-muted-foreground",
                )}
              >
                {preview.length} characters · {smsParts} SMS part
                {smsParts > 1 ? "s" : ""}
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
