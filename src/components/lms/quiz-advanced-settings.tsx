"use client"

import { Plus, Trash2 } from "lucide-react"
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
import { Switch } from "@/components/ui/switch"
import { reviewModes, type QuizOptions } from "@/lib/lms-rules"

type Option = { value: string; label: string }

const negativeItems: Option[] = [
  { value: "0", label: "No negative marking" },
  { value: "0.25", label: "Lose ¼ of the marks" },
  { value: "0.5", label: "Lose ½ of the marks" },
]
const reviewLabels: Record<QuizOptions["review"], string> = {
  "Answers and marks": "Answers and marks",
  "Marks only": "Marks only",
  Nothing: "Nothing until published",
}
const reviewItems: Option[] = reviewModes.map((r) => ({
  value: r,
  label: reviewLabels[r],
}))

export type ExtraTime = { studentId: string; minutes: string }

function Pick({
  id,
  label,
  value,
  items,
  onChange,
}: {
  id: string
  label: string
  value: string
  items: Option[]
  onChange: (v: string) => void
}) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select
        value={value}
        items={items}
        onValueChange={(v) => v && onChange(v)}
      >
        <SelectTrigger id={id} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {items.map((i) => (
            <SelectItem key={i.value} value={i.value}>
              {i.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  )
}

/**
 * Exam-style options for a quiz: random draw from the chosen questions,
 * sections by unit, negative marking, time per question, what students see
 * afterwards, lockdown and extra time for individual students.
 */
export function QuizAdvancedSettings({
  value: o,
  onChange,
  extra,
  onExtraChange,
  chosenCount,
  students,
}: {
  value: QuizOptions
  onChange: (next: QuizOptions) => void
  extra: ExtraTime[]
  onExtraChange: (next: ExtraTime[]) => void
  chosenCount: number
  students: Option[]
}) {
  const set = (patch: Partial<QuizOptions>) => onChange({ ...o, ...patch })
  const drawError =
    o.draw && o.draw > chosenCount
      ? `Only ${chosenCount} questions are chosen`
      : null
  const free = students.filter(
    (s) => !extra.some((e) => e.studentId === s.value),
  )

  return (
    <Card className="h-fit">
      <CardContent className="grid gap-4">
        <h2 className="font-semibold">Exam options</h2>
        <Field>
          <FieldLabel htmlFor="qa-draw">Questions per student</FieldLabel>
          <Input
            id="qa-draw"
            inputMode="numeric"
            placeholder={`All ${chosenCount}`}
            value={o.draw ?? ""}
            onChange={(e) => {
              const n = e.target.value.replace(/\D/g, "")
              set({ draw: n ? Number(n) : null })
            }}
          />
          <FieldDescription>
            {drawError ??
              "Leave empty for all. Otherwise each student gets a random set from the chosen questions."}
          </FieldDescription>
        </Field>
        <label className="flex items-center justify-between gap-3 text-sm">
          <span>Group questions into sections by unit</span>
          <Switch
            checked={o.sectionsByUnit}
            onCheckedChange={(v) => set({ sectionsByUnit: v })}
          />
        </label>
        <Pick
          id="qa-neg"
          label="Wrong answers"
          value={String(o.negative)}
          items={negativeItems}
          onChange={(v) =>
            set({ negative: Number(v) as QuizOptions["negative"] })
          }
        />
        <Field>
          <FieldLabel htmlFor="qa-perq">Seconds per question</FieldLabel>
          <Input
            id="qa-perq"
            inputMode="numeric"
            placeholder="No limit"
            value={o.perQuestionSeconds ?? ""}
            onChange={(e) => {
              const n = e.target.value.replace(/\D/g, "").slice(0, 4)
              set({ perQuestionSeconds: n ? Number(n) : null })
            }}
          />
          <FieldDescription>
            At least 10 seconds, or leave empty.
          </FieldDescription>
        </Field>
        <Pick
          id="qa-review"
          label="After submitting, students see"
          value={o.review}
          items={reviewItems}
          onChange={(v) => set({ review: v as QuizOptions["review"] })}
        />
        <Field orientation="horizontal">
          <div className="flex-1">
            <FieldLabel htmlFor="qa-lock">Lockdown</FieldLabel>
            <FieldDescription>
              Full screen, and leaving the tab is logged for you.
            </FieldDescription>
          </div>
          <Switch
            id="qa-lock"
            checked={o.lockdown}
            onCheckedChange={(v) => set({ lockdown: v })}
          />
        </Field>
        <Field>
          <FieldLabel>Extra time</FieldLabel>
          {extra.map((row, i) => (
            <div key={row.studentId} className="flex items-center gap-2">
              <span className="min-w-0 flex-1 truncate text-sm">
                {students.find((s) => s.value === row.studentId)?.label ??
                  "Student"}
              </span>
              <Input
                aria-label="Extra minutes"
                inputMode="numeric"
                className="h-8 w-16"
                value={row.minutes}
                onChange={(e) =>
                  onExtraChange(
                    extra.map((r, k) =>
                      k === i
                        ? {
                            ...r,
                            minutes: e.target.value
                              .replace(/\D/g, "")
                              .slice(0, 3),
                          }
                        : r,
                    ),
                  )
                }
              />
              <span className="text-xs text-muted-foreground">min</span>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Remove extra time"
                onClick={() => onExtraChange(extra.filter((_, k) => k !== i))}
              >
                <Trash2 />
              </Button>
            </div>
          ))}
          {free.length > 0 ? (
            <Select
              value={null}
              items={free}
              onValueChange={(v) =>
                v && onExtraChange([...extra, { studentId: v, minutes: "10" }])
              }
            >
              <SelectTrigger
                size="sm"
                className="w-fit"
                aria-label="Add extra time"
              >
                <Plus /> <SelectValue placeholder="Add extra time" />
              </SelectTrigger>
              <SelectContent>
                {free.map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <FieldDescription>
              {students.length
                ? "Every student has extra time."
                : "No students on this batch yet."}
            </FieldDescription>
          )}
        </Field>
      </CardContent>
    </Card>
  )
}
