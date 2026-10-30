"use client"

import { useState } from "react"
import Link from "next/link"
import { CheckCircle2, Megaphone, Undo2 } from "lucide-react"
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
import { Field, FieldLabel } from "@/components/ui/field"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { EmptyState } from "@/components/shared/empty-state"
import { StatusBadge } from "@/components/shared/status-badge"
import { resultTone } from "@/components/exams/exam-ui"
import type { ResultStatus } from "@/lib/mock/exams"
import { TODAY, formatDate } from "@/lib/time"

export type SheetCard = {
  id: string
  batch: string
  unit: string
  unitNo: number
  status: ResultStatus
  submittedBy: string
  updated: string
  students: number
  passRate: number
  average: number
}

const views = [
  "Pending approval",
  "Approved",
  "Draft",
  "Returned",
  "Published",
] as const

export function ResultSheetsList({ sheets }: { sheets: SheetCard[] }) {
  const [view, setView] = useState<(typeof views)[number]>("Pending approval")
  const shown = sheets.filter((s) => s.status === view)
  return (
    <Card className="gap-0 py-0">
      <div className="overflow-x-auto border-b p-4">
        <Tabs value={view} onValueChange={(v) => setView(v as typeof view)}>
          <TabsList>
            {views.map((v) => (
              <TabsTrigger key={v} value={v}>
                {v} ({sheets.filter((s) => s.status === v).length})
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>
      {shown.length ? (
        <ul className="divide-y">
          {shown.map((s) => (
            <li key={s.id}>
              <Link
                href={`/admin/exams/results/${s.id}`}
                className="grid gap-2 p-4 hover:bg-accent/40 sm:grid-cols-[1fr_auto] sm:items-center"
              >
                <div className="min-w-0">
                  <p className="font-medium">
                    {s.batch} · Unit {s.unitNo}: {s.unit}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {s.students} students · average {s.average}% · pass rate{" "}
                    {s.passRate}% · by {s.submittedBy} · {formatDate(s.updated)}
                  </p>
                </div>
                <StatusBadge status={s.status} tone={resultTone[s.status]} />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="p-4">
          <EmptyState
            title="Nothing here"
            description="Result sheets move here as trainers send them and the coordinator decides."
          />
        </div>
      )}
    </Card>
  )
}

/** Coordinator actions on one result sheet: approve, return with a note, publish. */
export function SheetActions({
  initial,
  label,
}: {
  initial: ResultStatus
  label: string
}) {
  const [status, setStatus] = useState(initial)
  const [returning, setReturning] = useState(false)
  const [note, setNote] = useState("")

  return (
    <div className="flex flex-wrap items-center gap-2">
      <StatusBadge status={status} tone={resultTone[status]} />
      {status === "Pending approval" && (
        <>
          <Button variant="outline" onClick={() => setReturning(true)}>
            <Undo2 /> Return
          </Button>
          <Button
            onClick={() => {
              setStatus("Approved")
              toast.success("Results approved", {
                description: `${label} — publish when ready to show students. (Demo)`,
              })
            }}
          >
            <CheckCircle2 /> Approve
          </Button>
        </>
      )}
      {status === "Approved" && (
        <Button
          onClick={() => {
            setStatus("Published")
            toast.success("Results published", {
              description: `Students and guardians notified on ${formatDate(TODAY)} (portal, email, WhatsApp). (Demo)`,
            })
          }}
        >
          <Megaphone /> Publish to students
        </Button>
      )}
      <Dialog open={returning} onOpenChange={setReturning}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Return for changes</DialogTitle>
            <DialogDescription>
              The trainer can edit the marks again and re-send.
            </DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="return-note">What needs fixing?</FieldLabel>
            <Textarea
              id="return-note"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </Field>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReturning(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={note.trim().length < 5}
              onClick={() => {
                setStatus("Returned")
                setReturning(false)
                toast.success("Returned to the trainer")
              }}
            >
              Return
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
