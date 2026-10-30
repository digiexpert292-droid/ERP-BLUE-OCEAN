"use client"

import { useState } from "react"
import { Copy, Plus, Save, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { SectionTitle } from "@/components/shared/info-list"
import { StatusBadge } from "@/components/shared/status-badge"
import {
  CertificateView,
  type CertificateData,
} from "@/components/exams/exam-ui"
import type { CertificateTemplate, TemplateAccent } from "@/lib/mock/exams"
import { templateVariables } from "@/lib/exam-rules"
import { cn } from "@/lib/utils"

const accents: { id: TemplateAccent; label: string; swatch: string }[] = [
  { id: "navy", label: "Navy", swatch: "bg-navy-800" },
  { id: "ocean", label: "Ocean", swatch: "bg-ocean-600" },
  { id: "gold", label: "Gold", swatch: "bg-amber-600" },
]

const rules = [
  { key: "needResults", label: "All units passed & published" },
  { key: "needAttendance", label: "Attendance at least 75%" },
  { key: "needFees", label: "Fees fully paid" },
] as const

export function TemplateDesigner({
  initial,
  sample,
}: {
  initial: CertificateTemplate[]
  sample: CertificateData
}) {
  const [templates, setTemplates] = useState(initial)
  const [id, setId] = useState(initial[0]!.id)
  const t = templates.find((x) => x.id === id)!

  function patch(p: Partial<CertificateTemplate>) {
    setTemplates((list) => list.map((x) => (x.id === id ? { ...x, ...p } : x)))
  }

  function duplicate() {
    const copy = {
      ...t,
      id: `tpl-${Date.now()}`,
      name: `${t.name} (copy)`,
      active: false,
    }
    setTemplates((list) => [...list, copy])
    setId(copy.id)
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[300px_1fr]">
      <div className="grid content-start gap-4">
        <Card className="gap-0 py-0">
          <ul className="divide-y">
            {templates.map((x) => (
              <li key={x.id}>
                <button
                  type="button"
                  onClick={() => setId(x.id)}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 p-3 text-left text-sm hover:bg-accent/50",
                    x.id === id && "bg-accent",
                  )}
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{x.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {x.heading}
                    </span>
                  </span>
                  <StatusBadge
                    status={x.active ? "Active" : "Off"}
                    tone={x.active ? "success" : "neutral"}
                  />
                </button>
              </li>
            ))}
          </ul>
          <div className="flex gap-2 border-t p-3">
            <Button variant="outline" size="sm" onClick={duplicate}>
              <Copy /> Duplicate
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const blank: CertificateTemplate = {
                  ...t,
                  id: `tpl-${Date.now()}`,
                  name: "New template",
                  heading: "Certificate",
                  body: "Awarded to {{student_name}} for {{course}}.",
                  active: false,
                }
                setTemplates((list) => [...list, blank])
                setId(blank.id)
              }}
            >
              <Plus /> New
            </Button>
          </div>
        </Card>

        <Card>
          <CardContent className="grid gap-4">
            <SectionTitle title="Content" />
            <Field>
              <FieldLabel htmlFor="tpl-name">Template name</FieldLabel>
              <Input
                id="tpl-name"
                value={t.name}
                onChange={(e) => patch({ name: e.target.value })}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="tpl-heading">Heading</FieldLabel>
              <Input
                id="tpl-heading"
                value={t.heading}
                onChange={(e) => patch({ heading: e.target.value })}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="tpl-body">Text</FieldLabel>
              <Textarea
                id="tpl-body"
                rows={5}
                value={t.body}
                onChange={(e) => patch({ body: e.target.value })}
              />
              <FieldDescription>Click a variable to add it.</FieldDescription>
              <div className="flex flex-wrap gap-1">
                {templateVariables.map((v) => (
                  <button
                    key={v}
                    type="button"
                    className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] hover:bg-accent"
                    onClick={() => patch({ body: `${t.body} {{${v}}}` })}
                  >
                    {`{{${v}}}`}
                  </button>
                ))}
              </div>
            </Field>
            <Field>
              <FieldLabel>Colour</FieldLabel>
              <div className="flex gap-2">
                {accents.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    aria-pressed={t.accent === a.id}
                    onClick={() => patch({ accent: a.id })}
                    className={cn(
                      "flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs",
                      t.accent === a.id && "border-primary ring-1 ring-primary",
                    )}
                  >
                    <span className={cn("size-3 rounded-full", a.swatch)} />
                    {a.label}
                  </button>
                ))}
              </div>
            </Field>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="grid gap-4">
            <SectionTitle title="Signatures" />
            {t.signatories.map((sig, i) => (
              <div
                key={i}
                className="grid grid-cols-[1fr_1fr_auto] items-end gap-2"
              >
                <Field>
                  <FieldLabel htmlFor={`sig-n-${i}`}>Name</FieldLabel>
                  <Input
                    id={`sig-n-${i}`}
                    value={sig.name}
                    onChange={(e) =>
                      patch({
                        signatories: t.signatories.map((x, k) =>
                          k === i ? { ...x, name: e.target.value } : x,
                        ),
                      })
                    }
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor={`sig-r-${i}`}>Role</FieldLabel>
                  <Input
                    id={`sig-r-${i}`}
                    value={sig.role}
                    onChange={(e) =>
                      patch({
                        signatories: t.signatories.map((x, k) =>
                          k === i ? { ...x, role: e.target.value } : x,
                        ),
                      })
                    }
                  />
                </Field>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Remove ${sig.name}`}
                  onClick={() =>
                    patch({
                      signatories: t.signatories.filter((_, k) => k !== i),
                    })
                  }
                >
                  <Trash2 />
                </Button>
              </div>
            ))}
            {t.signatories.length < 3 && (
              <Button
                variant="outline"
                size="sm"
                className="w-fit"
                onClick={() =>
                  patch({
                    signatories: [...t.signatories, { name: "", role: "" }],
                  })
                }
              >
                <Plus /> Add signature
              </Button>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="grid gap-3">
            <SectionTitle
              title="Rules before issue"
              description="Checked on the Issue page."
            />
            {rules.map((r) => (
              <label
                key={r.key}
                className="flex items-center justify-between gap-3 text-sm"
              >
                {r.label}
                <Switch
                  checked={t[r.key]}
                  onCheckedChange={(c) => patch({ [r.key]: c })}
                />
              </label>
            ))}
            <label className="flex items-center justify-between gap-3 text-sm">
              QR code for online check
              <Switch
                checked={t.showQr}
                onCheckedChange={(c) => patch({ showQr: c })}
              />
            </label>
            <label className="flex items-center justify-between gap-3 text-sm">
              Active (can be issued)
              <Switch
                checked={t.active}
                onCheckedChange={(c) => patch({ active: c })}
              />
            </label>
          </CardContent>
        </Card>
      </div>

      <div className="grid content-start gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground">
            Live preview with sample data · A4 landscape
          </p>
          <Button
            disabled={!t.name.trim() || !t.heading.trim()}
            onClick={() =>
              toast.success(`${t.name} saved`, {
                description:
                  "New certificates use it; issued ones keep their wording. (Demo)",
              })
            }
          >
            <Save /> Save template
          </Button>
        </div>
        <CertificateView template={t} data={sample} />
      </div>
    </div>
  )
}
