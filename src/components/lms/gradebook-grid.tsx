"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { BookOpenCheck, FileSpreadsheet, Loader2, Scale } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { EmptyState } from "@/components/shared/empty-state"
import { downloadExcel } from "@/lib/excel"
import { gradeFor } from "@/lib/exam-rules"
import { categoryPercent } from "@/lib/lms-rules"
import { cn } from "@/lib/utils"
import { overrideEntry, saveCategories } from "@/server/modules/lms/actions"
import type { Gradebook } from "@/server/modules/lms/gradebook"

type Category = Gradebook["categories"][number]
type Item = Gradebook["items"][number]

const nameOf = (b: Gradebook) =>
  b.finished ? `${b.batchCode} (finished)` : b.batchCode

/** Students × marked items, weighted by category, with overrides that need a reason. */
export function GradebookGrid({ books }: { books: Gradebook[] }) {
  const router = useRouter()
  const [batchId, setBatchId] = useState(books[0]?.batchId ?? "")
  const [editing, setEditing] = useState<{
    studentId: string
    item: Item
  } | null>(null)
  const [weightsOpen, setWeightsOpen] = useState(false)
  const book = books.find((b) => b.batchId === batchId)
  if (!book)
    return (
      <EmptyState
        icon={BookOpenCheck}
        title="No gradebooks yet"
        description="Batches you teach or manage appear here."
      />
    )
  const categories = book.categories
  const weightSum = categories.reduce((n, c) => n + c.weight, 0)

  const scoresOf = (studentId: string) => book.scores[studentId] ?? {}
  const totals = (studentId: string) => ({
    perCategory: Object.fromEntries(
      categories.map((c) => [
        c.id,
        categoryPercent(
          book.items.filter((i) => i.categoryId === c.id),
          scoresOf(studentId),
        ),
      ]),
    ),
    total: book.totals[studentId] ?? null,
  })

  function exportExcel() {
    const b = book!
    downloadExcel(`gradebook-${b.batchCode}`, [
      {
        name: b.batchCode,
        rows: b.students.map((st) => {
          const s = scoresOf(st.id)
          const t = totals(st.id)
          return {
            Student: st.name,
            "Student no.": st.studentNo,
            ...Object.fromEntries(b.items.map((i) => [i.title, s[i.id] ?? ""])),
            ...Object.fromEntries(
              categories.map((c) => [`${c.name} %`, t.perCategory[c.id] ?? ""]),
            ),
            "Weighted total": t.total ?? "",
            Grade: t.total === null ? "" : gradeFor(t.total).grade,
          }
        }),
      },
    ])
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Select
          value={batchId}
          items={books.map((b) => ({ value: b.batchId, label: nameOf(b) }))}
          onValueChange={(v) => v && setBatchId(v)}
        >
          <SelectTrigger aria-label="Batch" className="w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {books.map((b) => (
              <SelectItem key={b.batchId} value={b.batchId}>
                {nameOf(b)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex flex-wrap gap-1.5 text-xs">
          {categories.map((c) => (
            <span key={c.id} className="rounded-full bg-muted px-2.5 py-1">
              {c.name} {c.weight}%
            </span>
          ))}
          {categories.length > 0 && weightSum !== 100 && (
            <span className="rounded-full bg-warning/15 px-2.5 py-1 text-warning">
              Weights add up to {weightSum}%
            </span>
          )}
        </div>
        <div className="ms-auto flex gap-2">
          {book.canEdit && categories.length > 0 && (
            <Button variant="outline" onClick={() => setWeightsOpen(true)}>
              <Scale /> Weights
            </Button>
          )}
          <Button variant="outline" onClick={exportExcel}>
            <FileSpreadsheet /> Export Excel
          </Button>
        </div>
      </div>

      <Card className="gap-0 overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead className="bg-muted/50 text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 text-start font-semibold uppercase">
                  Student
                </th>
                {book.items.map((i) => (
                  <th key={i.id} className="px-2 py-2 text-end font-medium">
                    {i.title}
                    <span className="block font-normal">/{i.max}</span>
                  </th>
                ))}
                {categories.map((c) => (
                  <th key={c.id} className="px-2 py-2 text-end font-medium">
                    {c.name}
                    <span className="block font-normal">{c.weight}%</span>
                  </th>
                ))}
                <th className="px-3 py-2 text-end font-semibold uppercase">
                  Weighted total
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {book.students.map((st) => {
                const s = scoresOf(st.id)
                const t = totals(st.id)
                return (
                  <tr key={st.id} className="hover:bg-muted/30">
                    <td className="px-3 py-1.5 font-medium whitespace-nowrap">
                      {st.name}
                    </td>
                    {book.items.map((i) => {
                      const o = book.overrides[st.id]?.[i.id]
                      const missed = book.missing[st.id]?.[i.id]
                      return (
                        <td key={i.id} className="px-2 py-1 text-end">
                          <button
                            type="button"
                            disabled={!book.canEdit}
                            title={
                              o
                                ? `Changed: ${o}`
                                : missed
                                  ? "Never handed in: counts as 0"
                                  : book.canEdit
                                    ? "Change this mark"
                                    : undefined
                            }
                            onClick={() =>
                              setEditing({ studentId: st.id, item: i })
                            }
                            className={cn(
                              "min-w-10 rounded px-1.5 py-0.5 tabular-nums enabled:hover:bg-accent",
                              o && "bg-warning/15 font-medium text-warning",
                              missed && "text-destructive",
                              s[i.id] === undefined && "text-muted-foreground",
                            )}
                          >
                            {s[i.id] ?? "—"}
                            {missed && (
                              <span className="block text-[10px] leading-none">
                                missing
                              </span>
                            )}
                          </button>
                        </td>
                      )
                    })}
                    {categories.map((c) => (
                      <td
                        key={c.id}
                        className="px-2 py-1.5 text-end text-muted-foreground tabular-nums"
                      >
                        {t.perCategory[c.id] ?? "—"}
                      </td>
                    ))}
                    <td className="px-3 py-1.5 text-end font-semibold tabular-nums">
                      {t.total === null
                        ? "—"
                        : `${t.total}% · ${gradeFor(t.total).grade}`}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>
      <p className="text-xs text-muted-foreground">
        Items appear as assignments and quizzes are published and unit marks are
        approved. Work never handed in counts as 0 once its assignment or quiz
        is closed. Categories with no marks yet are left out of the total.
      </p>

      {book.items.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No marks for {book.batchCode} yet.
        </p>
      )}

      <OverrideDialog
        key={editing ? `${editing.studentId}:${editing.item.id}` : "none"}
        target={editing}
        studentName={
          book.students.find((s) => s.id === editing?.studentId)?.name ?? ""
        }
        current={
          editing ? scoresOf(editing.studentId)[editing.item.id] : undefined
        }
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null)
          router.refresh()
        }}
      />
      <WeightsDialog
        key={`${batchId}-${weightsOpen}`}
        open={weightsOpen}
        batchId={batchId}
        categories={categories}
        onClose={() => setWeightsOpen(false)}
        onSaved={() => {
          setWeightsOpen(false)
          router.refresh()
        }}
      />
    </div>
  )
}

function OverrideDialog({
  target,
  studentName,
  current,
  onClose,
  onSaved,
}: {
  target: { studentId: string; item: Item } | null
  studentName: string
  current: number | undefined
  onClose: () => void
  onSaved: () => void
}) {
  const [score, setScore] = useState(
    current === undefined ? "" : String(current),
  )
  const [reason, setReason] = useState("")
  const [saving, startTransition] = useTransition()

  function save() {
    if (!target) return
    startTransition(async () => {
      const result = await overrideEntry({
        itemId: target.item.id,
        studentId: target.studentId,
        score: Number(score),
        reason: reason.trim(),
      })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      toast.success("Mark changed", {
        description: "The reason is kept with the mark and in the audit log.",
      })
      onSaved()
    })
  }
  const max = target?.item.max ?? 0
  const n = Number(score)
  const scoreError =
    score !== "" && (n < 0 || n > max) ? `Between 0 and ${max}` : null
  const valid = score !== "" && !scoreError && reason.trim().length >= 5
  return (
    <Dialog open={!!target} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Change mark</DialogTitle>
          <DialogDescription>
            {studentName} · {target?.item.title}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <Field data-invalid={!!scoreError || undefined}>
            <FieldLabel htmlFor="ov-score">New mark (out of {max})</FieldLabel>
            <Input
              id="ov-score"
              inputMode="decimal"
              value={score}
              aria-invalid={!!scoreError}
              onChange={(e) => setScore(e.target.value)}
            />
            {scoreError && <FieldError>{scoreError}</FieldError>}
          </Field>
          <Field>
            <FieldLabel htmlFor="ov-reason">Reason</FieldLabel>
            <Input
              id="ov-reason"
              placeholder="e.g. Re-marked after appeal"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={!valid || saving} onClick={save}>
            {saving && <Loader2 className="animate-spin" />}
            Save change
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function WeightsDialog({
  open,
  batchId,
  categories,
  onClose,
  onSaved,
}: {
  open: boolean
  batchId: string
  categories: Category[]
  onClose: () => void
  onSaved: () => void
}) {
  const [draft, setDraft] = useState(categories)
  const [saving, startTransition] = useTransition()
  const sum = draft.reduce((n, c) => n + c.weight, 0)

  function save() {
    startTransition(async () => {
      const result = await saveCategories({
        batchId,
        categories: draft.map((c) => ({ id: c.id, weight: c.weight })),
      })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      toast.success("Weights saved")
      onSaved()
    })
  }
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Category weights</DialogTitle>
          <DialogDescription>
            How much each category counts in the total.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          {draft.map((c, i) => (
            <div key={c.id} className="flex items-center gap-3">
              <span className="flex-1 text-sm">{c.name}</span>
              <Input
                aria-label={`${c.name} weight`}
                inputMode="numeric"
                className="h-8 w-16 text-end"
                value={String(c.weight)}
                onChange={(e) =>
                  setDraft((d) =>
                    d.map((x, k) =>
                      k === i
                        ? {
                            ...x,
                            weight: Number(e.target.value.replace(/\D/g, "")),
                          }
                        : x,
                    ),
                  )
                }
              />
              <span className="text-sm text-muted-foreground">%</span>
            </div>
          ))}
          <p
            className={cn(
              "text-sm",
              sum === 100 ? "text-muted-foreground" : "text-warning",
            )}
          >
            Total {sum}%{sum !== 100 && " — the weights must add up to 100%"}
          </p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={sum !== 100 || saving} onClick={save}>
            {saving && <Loader2 className="animate-spin" />}
            Save weights
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
