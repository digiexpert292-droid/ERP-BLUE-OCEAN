"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Plus, Save, Send } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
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
import { Switch } from "@/components/ui/switch"
import { StatusBadge } from "@/components/shared/status-badge"
import { QuestionEditor } from "@/components/lms/question-editor"
import type { Question } from "@/lib/mock/lms"
import { TODAY, addDays } from "@/lib/time"
import { cn } from "@/lib/utils"

type BatchOption = {
  id: string
  code: string
  courseId: string
  units: string[]
}

export function QuizBuilder({
  batches,
  questions: initialBank,
  mode,
  backHref,
}: {
  batches: BatchOption[]
  questions: Question[]
  /** Trainers send quizzes for coordinator approval; admins publish directly. */
  mode: "admin" | "trainer"
  backHref: string
}) {
  const router = useRouter()
  const [bank, setBank] = useState(initialBank)
  const [title, setTitle] = useState("")
  const [batchId, setBatchId] = useState<string | null>(batches[0]?.id ?? null)
  const [timeLimit, setTimeLimit] = useState("15")
  const [attempts, setAttempts] = useState("1")
  const [opens, setOpens] = useState(addDays(TODAY, 1))
  const [closes, setCloses] = useState(addDays(TODAY, 4))
  const [shuffle, setShuffle] = useState(true)
  const [instantResults, setInstantResults] = useState(true)
  const [picked, setPicked] = useState<string[]>([])
  const [adding, setAdding] = useState(false)

  const batch = batches.find((b) => b.id === batchId)
  const available = bank.filter((q) => q.courseId === batch?.courseId)
  const chosen = available.filter((q) => picked.includes(q.id))
  const total = chosen.reduce((n, q) => n + q.marks, 0)
  const errors = [
    title.trim().length < 3 && "Add a title",
    !batch && "Choose a batch",
    !chosen.length && "Pick at least one question",
    closes <= opens && "Close date must be after the open date",
    !(Number(timeLimit) > 0) && "Set a time limit",
  ].filter(Boolean) as string[]

  function finish(kind: "draft" | "submit") {
    const msg =
      kind === "draft"
        ? "Quiz saved as draft"
        : mode === "trainer"
          ? "Quiz sent to the coordinator for approval"
          : "Quiz published"
    toast.success(msg, {
      description:
        kind === "submit" && mode === "admin"
          ? `Students in ${batch!.code} see it when it opens. (Demo)`
          : undefined,
    })
    router.push(backHref)
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
      <Card className="h-fit">
        <CardContent className="grid gap-4">
          <h2 className="font-semibold">Settings</h2>
          <Field>
            <FieldLabel htmlFor="qz-title">Title</FieldLabel>
            <Input
              id="qz-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Networking Basics"
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="qz-batch">Batch</FieldLabel>
            <Select
              value={batchId}
              items={batches.map((b) => ({ value: b.id, label: b.code }))}
              onValueChange={(v) => {
                setBatchId(v)
                setPicked([])
              }}
            >
              <SelectTrigger id="qz-batch" className="w-full">
                <SelectValue placeholder="Select batch" />
              </SelectTrigger>
              <SelectContent>
                {batches.map((b) => (
                  <SelectItem key={b.id} value={b.id}>
                    {b.code}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field>
              <FieldLabel htmlFor="qz-time">Time limit (min)</FieldLabel>
              <Input
                id="qz-time"
                inputMode="numeric"
                value={timeLimit}
                onChange={(e) =>
                  setTimeLimit(e.target.value.replace(/\D/g, ""))
                }
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="qz-att">Attempts</FieldLabel>
              <Input
                id="qz-att"
                inputMode="numeric"
                value={attempts}
                onChange={(e) =>
                  setAttempts(e.target.value.replace(/\D/g, "") || "1")
                }
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="qz-open">Opens</FieldLabel>
              <Input
                id="qz-open"
                type="date"
                value={opens}
                onChange={(e) => setOpens(e.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="qz-close">Closes</FieldLabel>
              <Input
                id="qz-close"
                type="date"
                value={closes}
                onChange={(e) => setCloses(e.target.value)}
              />
            </Field>
          </div>
          <label className="flex items-center justify-between gap-3 text-sm">
            <span>Shuffle question order</span>
            <Switch checked={shuffle} onCheckedChange={setShuffle} />
          </label>
          <Field orientation="horizontal">
            <div className="flex-1">
              <FieldLabel htmlFor="qz-results">
                Show results immediately
              </FieldLabel>
              <FieldDescription>
                Off: students see marks after you publish them.
              </FieldDescription>
            </div>
            <Switch
              id="qz-results"
              checked={instantResults}
              onCheckedChange={setInstantResults}
            />
          </Field>
        </CardContent>
      </Card>

      <div className="grid content-start gap-4">
        <Card className="gap-0 p-0">
          <div className="flex flex-wrap items-center gap-3 border-b p-4">
            <div>
              <h2 className="font-semibold">Questions from the bank</h2>
              <p className="text-xs text-muted-foreground">
                {chosen.length} selected · {total} marks
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              className="ml-auto"
              disabled={!batch}
              onClick={() => setAdding(true)}
            >
              <Plus /> New question
            </Button>
          </div>
          <ul className="divide-y">
            {available.map((q) => {
              const on = picked.includes(q.id)
              return (
                <li key={q.id}>
                  <label
                    className={cn(
                      "flex cursor-pointer items-start gap-3 p-4 hover:bg-muted/40",
                      on && "bg-wave-50 dark:bg-wave-400/10",
                    )}
                  >
                    <Checkbox
                      className="mt-0.5"
                      checked={on}
                      onCheckedChange={(c) =>
                        setPicked((p) =>
                          c ? [...p, q.id] : p.filter((x) => x !== q.id),
                        )
                      }
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{q.text}</p>
                      <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <StatusBadge status={q.type} tone="info" />
                        {q.unit} · {q.marks} mark{q.marks > 1 ? "s" : ""}
                      </p>
                    </div>
                  </label>
                </li>
              )
            })}
            {!available.length && (
              <li className="p-8 text-center text-sm text-muted-foreground">
                No questions for this course yet — add one.
              </li>
            )}
          </ul>
        </Card>

        {errors.length > 0 && (
          <p className="text-sm text-muted-foreground">
            Before sending: {errors.join(" · ")}.
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href={backHref} />}
          >
            Cancel
          </Button>
          <Button
            variant="outline"
            disabled={title.trim().length < 3}
            onClick={() => finish("draft")}
          >
            <Save /> Save draft
          </Button>
          <Button disabled={errors.length > 0} onClick={() => finish("submit")}>
            <Send /> {mode === "trainer" ? "Send for approval" : "Publish"}
          </Button>
        </div>
      </div>

      {batch && (
        <QuestionEditor
          open={adding}
          onOpenChange={setAdding}
          courseId={batch.courseId}
          units={batch.units}
          onSave={(q) => {
            setBank((b) => [...b, q])
            setPicked((p) => [...p, q.id])
            toast.success("Question added and selected")
          }}
        />
      )}
    </div>
  )
}
