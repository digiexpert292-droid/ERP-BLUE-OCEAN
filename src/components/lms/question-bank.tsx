"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { CheckCircle2, Pencil, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { StatusBadge } from "@/components/shared/status-badge"
import { QuizGenerator } from "@/components/ai/quiz-generator"
import { QuestionEditor } from "@/components/lms/question-editor"
import { QuestionImportDialog } from "@/components/lms/question-import-dialog"
import { questionTypes, type Question } from "@/lib/lms-rules"
import {
  deleteQuestion,
  importQuestions,
  saveQuestion,
} from "@/server/modules/lms/actions"
import type { BankCourse } from "@/server/modules/lms/questions"

export type ItemStat = {
  facility: number
  discrimination: number
  attempts: number
}

/** A hint about a question from how students answered it, or null when it looks fine. */
function statHint(s: ItemStat): string | null {
  if (s.facility > 90) return "Too easy"
  if (s.facility < 20) return "Too hard"
  if (s.discrimination < 0.2) return "Check wording"
  return null
}

export function QuestionBank({
  courses,
  questions,
  stats = {},
}: {
  courses: BankCourse[]
  questions: Question[]
  /** Question id → answer statistics from past attempts. */
  stats?: Record<string, ItemStat>
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [courseId, setCourseId] = useState(courses[0]!.id)
  const [type, setType] = useState("all")
  const [tag, setTag] = useState("all")
  /** The question being edited; `null` adds a new one. */
  const [editing, setEditing] = useState<Question | null>(null)
  const [editorOpen, setEditorOpen] = useState(false)
  const course = courses.find((c) => c.id === courseId)!
  const list = questions.filter(
    (q) =>
      q.courseId === courseId &&
      (type === "all" || q.type === type) &&
      (tag === "all" || q.tags?.includes(tag)),
  )
  const tagItems = [
    { value: "all", label: "All tags" },
    ...[
      ...new Set(
        questions
          .filter((q) => q.courseId === courseId)
          .flatMap((q) => q.tags ?? []),
      ),
    ]
      .sort()
      .map((t) => ({ value: t, label: t })),
  ]
  const typeItems = [
    { value: "all", label: "All types" },
    ...questionTypes.map((t) => ({
      value: t,
      label: t,
    })),
  ]

  async function save(q: Question): Promise<boolean> {
    const result = await saveQuestion({ ...q, id: q.id || undefined })
    if (!result.ok) {
      toast.error(result.error)
      return false
    }
    toast.success(
      result.data.created ? "Question added to the bank" : "Question saved",
    )
    router.refresh()
    return true
  }

  function remove(q: Question) {
    startTransition(async () => {
      const result = await deleteQuestion({ id: q.id })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      toast.success(
        result.data.archived ? "Question archived" : "Question deleted",
        {
          description: result.data.archived
            ? "Quizzes already use it, so they keep it; it leaves the bank."
            : undefined,
        },
      )
      router.refresh()
    })
  }

  /** Saves AI-drafted questions the trainer kept. */
  function addDrafted(drafts: Question[]) {
    startTransition(async () => {
      const result = await importQuestions({
        courseId,
        rows: drafts.map((question, i) => ({ line: i + 1, question })),
      })
      if (!result.ok) {
        toast.error(result.error, {
          description: result.fieldErrors?.rows?.slice(0, 3).join(" · "),
        })
        return
      }
      toast.success(`${result.data.added} questions added to the bank`)
      router.refresh()
    })
  }

  return (
    <div className="grid gap-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <Select
          value={courseId}
          items={courses.map((c) => ({ value: c.id, label: c.name }))}
          onValueChange={(v) => v && setCourseId(v)}
        >
          <SelectTrigger className="h-9 min-w-64" aria-label="Course">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {courses.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={type}
          items={typeItems}
          onValueChange={(v) => setType(v ?? "all")}
        >
          <SelectTrigger className="h-9 min-w-44" aria-label="Question type">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {typeItems.map((t) => (
              <SelectItem key={t.value} value={t.value}>
                {t.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={tag}
          items={tagItems}
          onValueChange={(v) => setTag(v ?? "all")}
        >
          <SelectTrigger className="h-9 min-w-36" aria-label="Tag">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {tagItems.map((t) => (
              <SelectItem key={t.value} value={t.value}>
                {t.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="text-sm text-muted-foreground">
          {list.length} questions
        </span>
        <div className="flex flex-wrap gap-2 sm:ms-auto">
          <QuizGenerator
            key={courseId}
            courseId={courseId}
            units={course.units}
            onAdd={addDrafted}
          />
          <QuestionImportDialog courseId={courseId} />
          <Button
            onClick={() => {
              setEditing(null)
              setEditorOpen(true)
            }}
          >
            <Plus /> Add question
          </Button>
        </div>
      </div>

      <Card className="gap-0 p-0">
        <ul className="divide-y">
          {list.map((q, i) => (
            <li key={q.id} className="grid gap-2 p-4">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-muted-foreground">
                  Q{i + 1}
                </span>
                <StatusBadge status={q.type} tone="info" />
                <StatusBadge
                  status={q.difficulty}
                  tone={
                    q.difficulty === "Hard"
                      ? "danger"
                      : q.difficulty === "Medium"
                        ? "warning"
                        : "success"
                  }
                />
                <span className="text-muted-foreground">
                  {q.unit} · {q.marks} mark{q.marks > 1 ? "s" : ""}
                  {q.outcome ? ` · ${q.outcome}` : ""}
                </span>
                {q.tags?.map((t) => (
                  <span
                    key={t}
                    className="rounded-full bg-muted px-2 py-0.5 text-muted-foreground"
                  >
                    #{t}
                  </span>
                ))}
                {stats[q.id] && (
                  <span className="ms-auto flex items-center gap-2 text-muted-foreground tabular-nums">
                    <span title="Share of students who got it right">
                      {stats[q.id]!.facility}% right
                    </span>
                    <span title="How well it separates strong and weak students">
                      disc. {stats[q.id]!.discrimination.toFixed(2)}
                    </span>
                    {statHint(stats[q.id]!) && (
                      <StatusBadge
                        status={statHint(stats[q.id]!)!}
                        tone="warning"
                      />
                    )}
                  </span>
                )}
              </div>
              <div className="flex items-start gap-2">
                <p className="flex-1 text-sm font-medium whitespace-pre-line">
                  {q.text}
                </p>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Edit question"
                  onClick={() => {
                    setEditing(q)
                    setEditorOpen(true)
                  }}
                >
                  <Pencil />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Delete question"
                  disabled={pending}
                  onClick={() => remove(q)}
                >
                  <Trash2 />
                </Button>
              </div>
              {q.options && (
                <ul className="grid gap-1 sm:grid-cols-2">
                  {q.options.map((o, k) => {
                    const right =
                      k === q.answer || (q.answers?.includes(k) ?? false)
                    return (
                      <li
                        key={k}
                        className={
                          right
                            ? "flex items-center gap-1.5 text-sm font-medium text-success"
                            : "text-sm text-muted-foreground"
                        }
                      >
                        {right && <CheckCircle2 className="size-3.5" />}
                        {String.fromCharCode(65 + k)}. {o}
                      </li>
                    )
                  })}
                </ul>
              )}
              <AnswerKey q={q} />
            </li>
          ))}
          {!list.length && (
            <li className="p-8 text-center text-sm text-muted-foreground">
              No questions for this course yet.
            </li>
          )}
        </ul>
      </Card>

      <QuestionEditor
        key={editing?.id ?? "new"}
        open={editorOpen}
        onOpenChange={setEditorOpen}
        courseId={courseId}
        units={course.units}
        initial={editing ?? undefined}
        onSave={save}
      />
    </div>
  )
}

/** The right answer for types that have no options to tick. */
function AnswerKey({ q }: { q: Question }) {
  const muted = "text-xs text-muted-foreground"
  switch (q.type) {
    case "Fill in the blank":
      return <p className={muted}>Accepted: {q.accepted?.join(", ")}</p>
    case "Matching":
      return (
        <p className={muted}>
          {q.pairs?.map(([a, b]) => `${a} → ${b}`).join(" · ")}
        </p>
      )
    case "Ordering":
      return <p className={muted}>Order: {q.order?.join(" → ")}</p>
    case "Numeric":
      return (
        <p className={muted}>
          Answer: {q.numeric?.value}
          {q.numeric?.tolerance ? ` ± ${q.numeric.tolerance}` : ""}
        </p>
      )
    case "Short answer":
    case "Essay":
    case "File response":
      return <p className={muted}>Marked by the trainer.</p>
    default:
      return null
  }
}
