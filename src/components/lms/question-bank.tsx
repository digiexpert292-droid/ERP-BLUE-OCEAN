"use client"

import { useState } from "react"
import { CheckCircle2, Plus } from "lucide-react"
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
import { QuestionEditor } from "@/components/lms/question-editor"
import type { Question } from "@/lib/mock/lms"

type CourseOption = { id: string; name: string; units: string[] }

export function QuestionBank({
  courses,
  questions: initial,
}: {
  courses: CourseOption[]
  questions: Question[]
}) {
  const [questions, setQuestions] = useState(initial)
  const [courseId, setCourseId] = useState(courses[0]!.id)
  const [type, setType] = useState("all")
  const [adding, setAdding] = useState(false)
  const course = courses.find((c) => c.id === courseId)!
  const list = questions.filter(
    (q) => q.courseId === courseId && (type === "all" || q.type === type),
  )
  const typeItems = [
    { value: "all", label: "All types" },
    ...["Multiple choice", "True / false", "Short answer"].map((t) => ({
      value: t,
      label: t,
    })),
  ]

  return (
    <div className="grid gap-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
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
        <span className="text-sm text-muted-foreground">
          {list.length} questions
        </span>
        <Button className="sm:ml-auto" onClick={() => setAdding(true)}>
          <Plus /> Add question
        </Button>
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
                </span>
              </div>
              <p className="text-sm font-medium">{q.text}</p>
              {q.options && (
                <ul className="grid gap-1 sm:grid-cols-2">
                  {q.options.map((o, k) => (
                    <li
                      key={k}
                      className={
                        k === q.answer
                          ? "flex items-center gap-1.5 text-sm font-medium text-success"
                          : "text-sm text-muted-foreground"
                      }
                    >
                      {k === q.answer && <CheckCircle2 className="size-3.5" />}
                      {String.fromCharCode(65 + k)}. {o}
                    </li>
                  ))}
                </ul>
              )}
              {q.type === "Short answer" && (
                <p className="text-xs text-muted-foreground">
                  Marked by the trainer.
                </p>
              )}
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
        open={adding}
        onOpenChange={setAdding}
        courseId={courseId}
        units={course.units}
        onSave={(q) => {
          setQuestions((all) => [...all, q])
          toast.success("Question added to the bank")
        }}
      />
    </div>
  )
}
