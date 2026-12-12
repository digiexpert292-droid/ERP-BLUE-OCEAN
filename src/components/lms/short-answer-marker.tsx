"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { StatusBadge } from "@/components/shared/status-badge"
import { markShortAnswer } from "@/server/modules/lms/actions"
import type { QuizResults } from "@/server/modules/lms/attempts"

type Item = QuizResults["toMark"][number]

/** Written quiz answers with a marks box each; saving recomputes the student's score. */
export function ShortAnswerMarker({
  items,
  canMark,
}: {
  items: Item[]
  canMark: boolean
}) {
  return (
    <ul className="divide-y">
      {items.map((item) => (
        <AnswerRow
          key={`${item.attemptId}-${item.questionId}`}
          item={item}
          canMark={canMark}
        />
      ))}
    </ul>
  )
}

function AnswerRow({ item, canMark }: { item: Item; canMark: boolean }) {
  const router = useRouter()
  const [marks, setMarks] = useState(
    item.marks !== undefined ? String(item.marks) : "",
  )
  const [error, setError] = useState<string | null>(null)
  const [saving, startTransition] = useTransition()

  function save() {
    setError(null)
    startTransition(async () => {
      const result = await markShortAnswer({
        attemptId: item.attemptId,
        questionId: item.questionId,
        marks: Number(marks),
      })
      if (!result.ok) {
        setError(result.fieldErrors?.marks?.[0] ?? result.error)
        return
      }
      toast.success(`Marked ${result.data.name}`, {
        description: `New score: ${result.data.score}`,
      })
      router.refresh()
    })
  }

  return (
    <li className="grid gap-2 p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium">
          {item.name}
          {item.attemptNo > 1 && (
            <span className="text-muted-foreground">
              {" "}
              · attempt {item.attemptNo}
            </span>
          )}
        </span>
        <StatusBadge
          status={item.marks !== undefined ? "Marked" : "To mark"}
          tone={item.marks !== undefined ? "success" : "warning"}
        />
      </div>
      <p className="text-muted-foreground">{item.question}</p>
      <p className="rounded-lg bg-muted/60 p-3 whitespace-pre-line">
        {item.answer}
      </p>
      {canMark && (
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            save()
          }}
        >
          <Input
            type="number"
            inputMode="decimal"
            min={0}
            max={item.max}
            step={0.5}
            aria-label={`Marks for ${item.name}, out of ${item.max}`}
            className="w-24"
            value={marks}
            onChange={(e) => setMarks(e.target.value)}
          />
          <span className="text-muted-foreground">/ {item.max}</span>
          <Button
            type="submit"
            size="sm"
            variant="outline"
            disabled={saving || marks === ""}
          >
            {saving && <Loader2 className="animate-spin" />}
            Save marks
          </Button>
          {error && <span className="text-destructive">{error}</span>}
        </form>
      )}
    </li>
  )
}
