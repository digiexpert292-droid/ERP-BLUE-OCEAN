"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { sendSurvey, updateSurvey } from "@/server/modules/engagement/actions"
import { Button } from "@/components/ui/button"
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
import { Switch } from "@/components/ui/switch"
import type { SurveyQuestion } from "@/lib/engagement-rules"

const kinds: { value: SurveyQuestion["kind"]; label: string }[] = [
  { value: "rating", label: "1–5 stars" },
  { value: "choice", label: "Choose one" },
  { value: "text", label: "Written answer" },
]

type Draft = { kind: SurveyQuestion["kind"]; text: string; options: string }
type AudienceChoice = { value: string; label: string }

/** A sent survey as its edit form needs it. */
export type SurveyValues = {
  id: string
  title: string
  audience: AudienceChoice
  anonymous: boolean
  closes: string
  questions: SurveyQuestion[]
  /** Someone answered: only the title and close date can change. */
  answered: boolean
}

/** "New survey" with its form. */
export function SurveyBuilder({ audiences }: { audiences: AudienceChoice[] }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus /> New survey
      </Button>
      <SurveyDialog open={open} onOpenChange={setOpen} audiences={audiences} />
    </>
  )
}

/** Create or edit a survey: audience, anonymous switch, dates and questions. */
export function SurveyDialog({
  open,
  onOpenChange,
  audiences,
  initial,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  audiences: AudienceChoice[]
  initial?: SurveyValues
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        {/* Mounted afresh each time, so nothing of the last survey stays. */}
        {open && (
          <SurveyFields
            audiences={audiences}
            initial={initial}
            onDone={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function SurveyFields({
  audiences: choices,
  initial,
  onDone,
}: {
  audiences: AudienceChoice[]
  initial?: SurveyValues
  onDone: () => void
}) {
  const router = useRouter()
  const [pending, start] = useTransition()
  // A survey for a finished batch keeps its audience in the list.
  const audiences =
    initial && !choices.some((c) => c.value === initial.audience.value)
      ? [initial.audience, ...choices]
      : choices
  const fixed = initial?.answered ?? false
  const [title, setTitle] = useState(initial?.title ?? "")
  const [audience, setAudience] = useState(
    initial?.audience.value ?? audiences[0]?.value ?? "",
  )
  const [anonymous, setAnonymous] = useState(initial?.anonymous ?? true)
  const [closes, setCloses] = useState(initial?.closes ?? "")
  const [questions, setQuestions] = useState<Draft[]>(
    initial?.questions.map((q) => ({
      kind: q.kind,
      text: q.text,
      options: q.options?.join(", ") ?? "",
    })) ?? [{ kind: "rating", text: "", options: "" }],
  )
  const setQ = (i: number, patch: Partial<Draft>) =>
    setQuestions((all) => all.map((q, k) => (k === i ? { ...q, ...patch } : q)))
  const valid =
    title.trim().length >= 3 &&
    !!closes &&
    questions.every(
      (q) =>
        q.text.trim().length >= 3 &&
        (q.kind !== "choice" ||
          q.options.split(",").filter((o) => o.trim()).length >= 2),
    )

  return (
    <>
      <DialogHeader>
        <DialogTitle>{initial ? "Edit survey" : "New survey"}</DialogTitle>
        <DialogDescription>
          {fixed
            ? "Students have answered, so only the title and close date can change."
            : "Anonymous surveys never show who answered — not even to admins."}
        </DialogDescription>
      </DialogHeader>
      <div className="grid max-h-[60vh] gap-4 overflow-y-auto pe-1 sm:grid-cols-2">
        <Field className="sm:col-span-2">
          <FieldLabel htmlFor="sv-title">Title</FieldLabel>
          <Input
            id="sv-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="sv-aud">Who answers</FieldLabel>
          <Select
            value={audience}
            items={audiences}
            disabled={fixed}
            onValueChange={(v) => v && setAudience(v)}
          >
            <SelectTrigger id="sv-aud" className="w-full">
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
          <FieldLabel htmlFor="sv-closes">Closes</FieldLabel>
          <Input
            id="sv-closes"
            type="date"
            value={closes}
            onChange={(e) => setCloses(e.target.value)}
          />
        </Field>
        <label className="flex items-center justify-between gap-3 rounded-lg border p-3 text-sm sm:col-span-2">
          <span className="font-medium">Anonymous</span>
          <Switch
            checked={anonymous}
            disabled={fixed}
            onCheckedChange={setAnonymous}
          />
        </label>
        <div className="grid gap-3 sm:col-span-2">
          {questions.map((q, i) => (
            <div key={i} className="grid gap-2 rounded-lg border p-3">
              <div className="flex items-center gap-2">
                <Select
                  value={q.kind}
                  items={kinds}
                  disabled={fixed}
                  onValueChange={(v) =>
                    v && setQ(i, { kind: v as SurveyQuestion["kind"] })
                  }
                >
                  <SelectTrigger
                    size="sm"
                    aria-label={`Question ${i + 1} type`}
                    className="w-36"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {kinds.map((k) => (
                      <SelectItem key={k.value} value={k.value}>
                        {k.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  aria-label={`Question ${i + 1}`}
                  placeholder="Question"
                  disabled={fixed}
                  className="h-8"
                  value={q.text}
                  onChange={(e) => setQ(i, { text: e.target.value })}
                />
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Remove question"
                  disabled={fixed || questions.length === 1}
                  onClick={() =>
                    setQuestions((all) => all.filter((_, k) => k !== i))
                  }
                >
                  <Trash2 />
                </Button>
              </div>
              {q.kind === "choice" && (
                <Input
                  aria-label={`Question ${i + 1} options`}
                  placeholder="Options, separated by commas"
                  disabled={fixed}
                  className="h-8"
                  value={q.options}
                  onChange={(e) => setQ(i, { options: e.target.value })}
                />
              )}
            </div>
          ))}
          <Button
            variant="ghost"
            size="sm"
            className="w-fit"
            disabled={fixed}
            onClick={() =>
              setQuestions((all) => [
                ...all,
                { kind: "rating", text: "", options: "" },
              ])
            }
          >
            <Plus /> Question
          </Button>
        </div>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button
          disabled={!valid || pending}
          onClick={() =>
            start(async () => {
              const values = {
                title,
                audience: JSON.parse(audience),
                anonymous,
                closes,
                questions: questions.map((q) => ({
                  kind: q.kind,
                  text: q.text,
                  options:
                    q.kind === "choice"
                      ? q.options
                          .split(",")
                          .map((o) => o.trim())
                          .filter(Boolean)
                      : undefined,
                })),
              }
              const r = initial
                ? await updateSurvey({ id: initial.id, ...values })
                : await sendSurvey(values)
              if (!r.ok) return void toast.error(r.error)
              const label =
                audiences.find((a) => a.value === audience)?.label ?? ""
              toast.success(
                initial ? "Survey saved" : `“${title.trim()}” sent to ${label}`,
              )
              onDone()
              router.refresh()
            })
          }
        >
          {initial ? "Save" : "Send survey"}
        </Button>
      </DialogFooter>
    </>
  )
}
