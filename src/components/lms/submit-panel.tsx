"use client"

import { useRef, useState } from "react"
import { CheckCircle2, FileUp, Loader2, Upload } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { StatusBadge } from "@/components/shared/status-badge"
import type { Submission } from "@/lib/mock/lms"
import { TODAY, formatDate } from "@/lib/time"

const MAX_MB = 20

/** Student upload: one PDF/DOCX, replaceable until the due date, flagged late after it. */
export function SubmitPanel({
  submission,
  due,
  closed,
  maxMarks,
}: {
  submission: Submission
  due: string
  closed: boolean
  maxMarks: number
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [state, setState] = useState(submission)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const late = TODAY > due

  function pick(f: File | undefined) {
    setError(null)
    if (!f) return
    if (!/\.(pdf|docx?)$/i.test(f.name))
      return setError("Upload a PDF or Word file.")
    if (f.size > MAX_MB * 1024 * 1024)
      return setError(`The file is larger than ${MAX_MB} MB.`)
    setFile(f)
  }

  async function submit() {
    if (!file) return
    setSending(true)
    await new Promise((r) => setTimeout(r, 700)) // stands in for the upload
    setState((s) => ({
      ...s,
      status: late ? "Late" : "Submitted",
      submittedOn: TODAY,
      file: file.name,
    }))
    setFile(null)
    setSending(false)
    toast.success("Assignment submitted", {
      description: late
        ? "Marked as late — your trainer can see this."
        : "Your trainer is notified. (Demo)",
    })
  }

  if (state.status === "Marked") {
    return (
      <Card>
        <CardContent className="grid gap-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Result</h2>
            <StatusBadge status="Marked" tone="success" />
          </div>
          <p className="text-3xl font-semibold tabular-nums">
            {state.marks}
            <span className="text-base text-muted-foreground">/{maxMarks}</span>
          </p>
          <p className="rounded-lg bg-muted/60 p-3 text-sm">{state.feedback}</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardContent className="grid gap-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Your submission</h2>
          <StatusBadge
            status={state.status}
            tone={
              state.status === "Late"
                ? "warning"
                : state.status === "Not submitted"
                  ? "neutral"
                  : "info"
            }
          />
        </div>
        {state.file && (
          <p className="flex items-center gap-2 rounded-lg bg-success/10 p-3 text-sm text-success">
            <CheckCircle2 className="size-4 shrink-0" />
            <span className="truncate">
              {state.file} ·{" "}
              {formatDate(state.submittedOn!, {
                day: "numeric",
                month: "short",
              })}
            </span>
          </p>
        )}
        {closed ? (
          <p className="text-sm text-muted-foreground">
            This assignment is closed for submissions.
          </p>
        ) : (
          <>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                pick(e.dataTransfer.files[0])
              }}
              className="grid place-items-center gap-2 rounded-xl border-2 border-dashed px-4 py-8 text-center hover:border-ring hover:bg-accent/40"
            >
              <FileUp className="size-6 text-muted-foreground" />
              <span className="text-sm font-medium">
                {file ? file.name : "Drop your file or click to choose"}
              </span>
              <span className="text-xs text-muted-foreground">
                PDF or Word, up to {MAX_MB} MB
              </span>
            </button>
            <input
              ref={inputRef}
              type="file"
              accept=".pdf,.doc,.docx"
              className="sr-only"
              onChange={(e) => pick(e.target.files?.[0])}
            />
            {error && (
              <p className="text-sm text-destructive" role="alert">
                {error}
              </p>
            )}
            {late && (
              <p className="text-xs text-warning">
                The due date has passed; this will be marked late.
              </p>
            )}
            <Button disabled={!file || sending} onClick={submit}>
              {sending ? <Loader2 className="animate-spin" /> : <Upload />}
              {state.file ? "Replace submission" : "Submit assignment"}
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  )
}
