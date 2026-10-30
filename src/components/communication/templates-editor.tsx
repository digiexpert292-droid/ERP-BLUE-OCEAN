"use client"

import { useRef, useState } from "react"
import { Mail, MessageCircle, Save, Smartphone } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import type { Template } from "@/lib/mock/communication"
import { cn } from "@/lib/utils"

const channelIcon = { Email: Mail, SMS: Smartphone, WhatsApp: MessageCircle }

function fill(text: string, values: Record<string, string>) {
  return text.replace(/\{\{(\w+)\}\}/g, (m, key: string) => values[key] ?? m)
}

/** Email, SMS and WhatsApp templates with {{variables}} and a live preview. */
export function TemplatesEditor({
  initial,
  sample,
}: {
  initial: Template[]
  sample: Record<string, string>
}) {
  const [templates, setTemplates] = useState(initial)
  const [currentId, setCurrentId] = useState(initial[0]!.id)
  const [dirty, setDirty] = useState(false)
  const bodyRef = useRef<HTMLTextAreaElement>(null)
  const t = templates.find((x) => x.id === currentId)!

  function patch(p: Partial<Template>) {
    setTemplates((all) =>
      all.map((x) => (x.id === currentId ? { ...x, ...p } : x)),
    )
    setDirty(true)
  }

  function insert(variable: string) {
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

  const unknown = [...t.body.matchAll(/\{\{(\w+)\}\}/g)]
    .map((m) => m[1]!)
    .filter((v) => !t.variables.includes(v))
  const preview = fill(t.body, sample)
  const smsParts = Math.ceil(preview.length / 160)

  return (
    <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
      <Card className="h-fit gap-0 p-2">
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
                  {x.name}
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
              {t.variables.map((v) => (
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
              disabled={!dirty || unknown.length > 0}
              onClick={() => {
                setDirty(false)
                toast.success("Template saved", {
                  description: "Used by the matching automatic notification.",
                })
              }}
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
