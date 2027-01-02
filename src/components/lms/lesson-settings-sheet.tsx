"use client"

import { useState } from "react"
import { FileUp } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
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
import {
  completionRules,
  type CompletionRule,
  type Lesson,
  type Release,
} from "@/lib/lms-rules"
import { passMark } from "@/lib/exam-rules"
import { formatDate } from "@/lib/time"

type Settings = Pick<
  Lesson,
  | "release"
  | "prerequisiteIds"
  | "minutes"
  | "completeWhen"
  | "quizIds"
  | "packageKind"
>
type QuizChoice = { id: string; label: string }

const releaseKinds: Release["kind"][] = [
  "Immediately",
  "On date",
  "After previous",
]

/** One line describing a lesson's rules, for the builder list. */
export function ruleSummary(l: Lesson, all: Lesson[]): string[] {
  const out: string[] = []
  if (l.release?.kind === "On date")
    out.push(
      `Opens ${formatDate(l.release.date, { day: "numeric", month: "short" })}`,
    )
  if (l.release?.kind === "After previous") out.push("After previous")
  for (const id of l.prerequisiteIds ?? [])
    out.push(`Needs “${all.find((x) => x.id === id)?.title ?? id}”`)
  if (l.minutes) out.push(`${l.minutes} min`)
  if (l.completeWhen) out.push(`Done when ${l.completeWhen.toLowerCase()}`)
  if (l.packageKind) out.push(l.packageKind)
  return out
}

/** Release, prerequisites, time and completion rule of one lesson. */
export function LessonSettingsSheet({
  lesson,
  earlier,
  quizzes,
  onClose,
  onSave,
}: {
  lesson: Lesson | null
  /** Lessons before this one in the course (possible prerequisites). */
  earlier: Lesson[]
  /** The course's quizzes, for "Quiz passed". */
  quizzes: QuizChoice[]
  onClose: () => void
  onSave: (id: string, settings: Settings) => void
}) {
  return (
    <Sheet open={!!lesson} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        {lesson && (
          <SettingsForm
            key={lesson.id}
            lesson={lesson}
            earlier={earlier}
            quizzes={quizzes}
            onClose={onClose}
            onSave={onSave}
          />
        )}
      </SheetContent>
    </Sheet>
  )
}

function SettingsForm({
  lesson,
  earlier,
  quizzes,
  onClose,
  onSave,
}: {
  lesson: Lesson
  earlier: Lesson[]
  quizzes: QuizChoice[]
  onClose: () => void
  onSave: (id: string, settings: Settings) => void
}) {
  const [kind, setKind] = useState<Release["kind"]>(
    lesson.release?.kind ?? "Immediately",
  )
  const [date, setDate] = useState(
    lesson.release?.kind === "On date" ? lesson.release.date : "",
  )
  const [prereqs, setPrereqs] = useState<string[]>(lesson.prerequisiteIds ?? [])
  const [minutes, setMinutes] = useState(String(lesson.minutes ?? ""))
  const [completeWhen, setCompleteWhen] = useState<CompletionRule>(
    lesson.completeWhen ?? "Viewed",
  )
  // A deleted quiz drops out of the choice.
  const [quizIds, setQuizIds] = useState<string[]>(
    (lesson.quizIds ?? []).filter((id) => quizzes.some((q) => q.id === id)),
  )
  const needsQuiz = completeWhen === "Quiz passed"
  const [packageKind, setPackageKind] = useState(lesson.packageKind ?? "SCORM")
  const valid =
    (kind !== "On date" || !!date) && (!needsQuiz || quizIds.length > 0)
  const release: Release | undefined =
    kind === "On date"
      ? { kind: "On date", date }
      : kind === "After previous"
        ? { kind: "After previous" }
        : undefined

  return (
    <>
      <SheetHeader>
        <SheetTitle>Lesson settings</SheetTitle>
        <SheetDescription>{lesson.title}</SheetDescription>
      </SheetHeader>
      <div className="grid gap-5 px-4">
        <Field>
          <FieldLabel htmlFor="lr-release">Release</FieldLabel>
          <Select
            value={kind}
            items={releaseKinds.map((k) => ({ value: k, label: k }))}
            onValueChange={(v) => v && setKind(v as Release["kind"])}
          >
            <SelectTrigger id="lr-release" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {releaseKinds.map((k) => (
                <SelectItem key={k} value={k}>
                  {k}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {kind === "On date" && (
            <Input
              aria-label="Release date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          )}
        </Field>
        <Field>
          <FieldLabel>Prerequisites</FieldLabel>
          {earlier.length ? (
            <div className="grid max-h-48 gap-2 overflow-y-auto">
              {earlier.map((l) => (
                <label key={l.id} className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={prereqs.includes(l.id)}
                    onCheckedChange={(v) =>
                      setPrereqs((p) =>
                        v === true ? [...p, l.id] : p.filter((x) => x !== l.id),
                      )
                    }
                  />
                  <span className="truncate">{l.title}</span>
                </label>
              ))}
            </div>
          ) : (
            <FieldDescription>This is the first lesson.</FieldDescription>
          )}
        </Field>
        <Field>
          <FieldLabel htmlFor="lr-minutes">Estimated minutes</FieldLabel>
          <Input
            id="lr-minutes"
            inputMode="numeric"
            value={minutes}
            onChange={(e) =>
              setMinutes(e.target.value.replace(/\D/g, "").slice(0, 3))
            }
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="lr-done">Counts as done when</FieldLabel>
          <Select
            value={completeWhen}
            items={completionRules.map((c) => ({ value: c, label: c }))}
            onValueChange={(v) => v && setCompleteWhen(v as CompletionRule)}
          >
            <SelectTrigger id="lr-done" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {completionRules.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        {needsQuiz && (
          <Field>
            <FieldLabel>Which quiz</FieldLabel>
            {quizzes.length ? (
              <>
                <div className="grid max-h-48 gap-2 overflow-y-auto">
                  {quizzes.map((q) => (
                    <label
                      key={q.id}
                      className="flex items-center gap-2 text-sm"
                    >
                      <Checkbox
                        checked={quizIds.includes(q.id)}
                        onCheckedChange={(v) =>
                          setQuizIds((all) =>
                            v === true
                              ? [...all, q.id]
                              : all.filter((x) => x !== q.id),
                          )
                        }
                      />
                      <span className="truncate">{q.label}</span>
                    </label>
                  ))}
                </div>
                <FieldDescription>
                  Tick the quiz of each batch. Students finish the lesson by
                  passing any ticked quiz of their own batch ({passMark()}% or
                  more); a batch with none ticked just marks it complete.
                </FieldDescription>
              </>
            ) : (
              <FieldDescription>
                This course has no quizzes yet. Make one first.
              </FieldDescription>
            )}
          </Field>
        )}
        {lesson.type === "Package" && (
          <Field>
            <FieldLabel htmlFor="lr-pkg">Package</FieldLabel>
            <Select
              value={packageKind}
              items={["SCORM", "xAPI", "H5P"].map((k) => ({
                value: k,
                label: k,
              }))}
              onValueChange={(v) =>
                v && setPackageKind(v as NonNullable<Lesson["packageKind"]>)
              }
            >
              <SelectTrigger id="lr-pkg" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {["SCORM", "xAPI", "H5P"].map((k) => (
                  <SelectItem key={k} value={k}>
                    {k}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex items-center gap-3 rounded-xl border border-dashed p-3 text-sm text-muted-foreground">
              <FileUp className="size-4 shrink-0" />
              Upload the .zip package. The player connects with the backend.
            </div>
          </Field>
        )}
      </div>
      <SheetFooter>
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button
          disabled={!valid}
          onClick={() =>
            onSave(lesson.id, {
              release,
              prerequisiteIds: prereqs.length ? prereqs : undefined,
              minutes: minutes ? Number(minutes) : undefined,
              completeWhen,
              quizIds: needsQuiz ? quizIds : undefined,
              packageKind: lesson.type === "Package" ? packageKind : undefined,
            })
          }
        >
          Save settings
        </Button>
      </SheetFooter>
    </>
  )
}
