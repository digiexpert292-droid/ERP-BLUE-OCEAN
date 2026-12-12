"use client"

import { useRef, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { CheckCircle2, FileUp, Loader2, Upload } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { StatusBadge } from "@/components/shared/status-badge"
import { formatDate } from "@/lib/time"
import { MAX_FILE_BYTES } from "@/server/storage/rules"
import { submitAssignment } from "@/server/modules/lms/actions"
import type { MyAssignmentDetail } from "@/server/modules/lms/submissions"

// The server refuses bigger files, so the panel checks the same limit first.
const MAX_MB = MAX_FILE_BYTES / (1024 * 1024)

/** Student upload: one file, replaceable until it is marked. */
export function SubmitPanel({
  assignment: a,
}: {
  assignment: MyAssignmentDetail
}) {
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [sending, startTransition] = useTransition()
  const closed = a.status === "Closed"
  const shut = closed || (a.overdue && !a.allowLate)

  function pick(f: File | undefined) {
    setError(null)
    if (!f) return
    if (f.size > MAX_MB * 1024 * 1024)
      return setError(`The file is larger than ${MAX_MB} MB.`)
    setFile(f)
  }

  function submit() {
    if (!file) return
    const form = new FormData()
    form.set("assignmentId", a.id)
    form.set("file", file)
    startTransition(async () => {
      const result = await submitAssignment(form)
      if (!result.ok) {
        setError(result.error)
        return
      }
      setFile(null)
      toast.success("Assignment submitted", {
        description: result.data.late
          ? "Handed in late — your trainer can see this."
          : "You can replace the file until it is marked.",
      })
      router.refresh()
    })
  }

  if (a.submission === "Marked") {
    return (
      <Card>
        <CardContent className="grid gap-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Result</h2>
            <StatusBadge status="Marked" tone="success" />
          </div>
          <p className="text-3xl font-semibold tabular-nums">
            {a.marks}
            <span className="text-base text-muted-foreground">
              /{a.maxMarks}
            </span>
          </p>
          {a.feedback && (
            <p className="rounded-lg bg-muted/60 p-3 text-sm whitespace-pre-line">
              {a.feedback}
            </p>
          )}
          {a.file && <SubmittedFile assignment={a} />}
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
            status={a.submission}
            tone={
              a.submission === "Late"
                ? "warning"
                : a.submission === "Not submitted"
                  ? "neutral"
                  : "info"
            }
          />
        </div>
        {a.file && <SubmittedFile assignment={a} />}
        {shut ? (
          <p className="text-sm text-muted-foreground">
            {closed
              ? "This assignment is closed for submissions."
              : "The due date has passed and late work is not accepted."}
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
                PDF, Word, slides, images or ZIP, up to {MAX_MB} MB
              </span>
            </button>
            <input
              ref={inputRef}
              type="file"
              className="sr-only"
              onChange={(e) => pick(e.target.files?.[0])}
            />
            {error && (
              <p className="text-sm text-destructive" role="alert">
                {error}
              </p>
            )}
            {a.overdue && (
              <p className="text-xs text-warning">
                The due date has passed; this will be marked late
                {a.latePenaltyPercent
                  ? ` and lose ${a.latePenaltyPercent}% of its marks`
                  : ""}
                .
              </p>
            )}
            <Button disabled={!file || sending} onClick={submit}>
              {sending ? <Loader2 className="animate-spin" /> : <Upload />}
              {a.file ? "Replace submission" : "Submit assignment"}
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  )
}

function SubmittedFile({ assignment: a }: { assignment: MyAssignmentDetail }) {
  return (
    <a
      href={`/api/files/${a.file!.key}`}
      className="flex items-center gap-2 rounded-lg bg-success/10 p-3 text-sm text-success hover:underline"
    >
      <CheckCircle2 className="size-4 shrink-0" />
      <span className="truncate">
        {a.file!.name} ·{" "}
        {formatDate(a.submittedOn!, { day: "numeric", month: "short" })}
      </span>
    </a>
  )
}
