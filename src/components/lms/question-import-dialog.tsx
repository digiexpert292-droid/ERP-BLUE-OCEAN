"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { FileUp } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { parseCsv } from "@/lib/csv"
import {
  questionCsvColumns,
  questionFromCsv,
  type Question,
} from "@/lib/lms-rules"
import { importQuestions } from "@/server/modules/lms/actions"

type Row = { line: number; question?: Question; error?: string }

/**
 * Import questions from a CSV file. Every row is checked first; the import
 * only goes ahead when all rows are good.
 */
export function QuestionImportDialog({ courseId }: { courseId: string }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [rows, setRows] = useState<Row[]>([])
  const [pending, startTransition] = useTransition()
  const bad = rows.filter((r) => r.error).length

  function close() {
    setOpen(false)
    setRows([])
  }

  function save() {
    startTransition(async () => {
      const result = await importQuestions({
        courseId,
        rows: rows.map((r) => ({ line: r.line, question: r.question })),
      })
      if (!result.ok) {
        toast.error(result.error, {
          description: result.fieldErrors?.rows?.slice(0, 5).join(" · "),
        })
        return
      }
      toast.success(`${result.data.added} questions imported`)
      close()
      router.refresh()
    })
  }

  return (
    <Dialog open={open} onOpenChange={(o) => (o ? setOpen(true) : close())}>
      <DialogTrigger render={<Button variant="outline" />}>
        <FileUp /> Import CSV
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Import questions</DialogTitle>
          <DialogDescription>
            Columns: {questionCsvColumns}. The first row is a header. For
            Multi-select join answer numbers with “|”; for Fill in the blank put
            the accepted answers in the options column; for Numeric put the
            number in answer and the allowed difference in options.
          </DialogDescription>
        </DialogHeader>
        <input
          type="file"
          accept=".csv,text/csv"
          aria-label="CSV file"
          className="text-sm"
          onChange={async (e) => {
            const file = e.target.files?.[0]
            if (!file) return
            const [, ...data] = parseCsv(await file.text())
            setRows(
              data
                .filter((cells) => cells.some((c) => c.trim()))
                .map((cells, i) => ({
                  line: i + 2,
                  ...questionFromCsv(cells, courseId),
                })),
            )
          }}
        />
        {rows.length > 0 && (
          <ul className="grid max-h-60 gap-1 overflow-y-auto text-sm">
            {rows.map((r) => (
              <li key={r.line} className="flex gap-2">
                <span className="w-14 shrink-0 text-muted-foreground">
                  Row {r.line}
                </span>
                {r.question ? (
                  <span className="min-w-0 truncate">
                    {r.question.type} · {r.question.text}
                  </span>
                ) : (
                  <span className="text-destructive">{r.error}</span>
                )}
              </li>
            ))}
          </ul>
        )}
        {bad > 0 && (
          <p className="text-sm text-destructive" role="alert">
            Fix the {bad === 1 ? "row" : `${bad} rows`} in red and choose the
            file again; nothing is imported until every row is right.
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={close}>
            Cancel
          </Button>
          <Button disabled={!rows.length || bad > 0 || pending} onClick={save}>
            {pending ? "Importing…" : `Import ${rows.length || ""}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
