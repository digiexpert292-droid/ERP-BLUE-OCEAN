"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Award, CheckCircle2, Eye, XCircle } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { PersonCell } from "@/components/shared/person-cell"
import { StatusBadge } from "@/components/shared/status-badge"
import {
  CertificateView,
  type CertificateData,
} from "@/components/exams/exam-ui"
import type { CertificateTemplate, Check } from "@/lib/exam-rules"
import { campusToday } from "@/lib/time"
import { EmptyState } from "@/components/shared/empty-state"
import type { Candidate } from "@/server/modules/certificates/issue"
import { issueCertificates } from "@/server/modules/certificates/actions"
import { cn } from "@/lib/utils"

function CheckCell({ check, required }: { check: Check; required: boolean }) {
  const Icon = check.ok ? CheckCircle2 : XCircle
  return (
    <span
      className={cn(
        "inline-flex items-start gap-1.5 text-xs",
        !required && "opacity-50",
        required && !check.ok && "text-destructive",
      )}
    >
      <Icon
        className={cn(
          "mt-px size-3.5 shrink-0",
          check.ok ? "text-success" : required ? "text-destructive" : "",
        )}
      />
      {check.detail}
      {!required && " (not needed)"}
    </span>
  )
}

export function IssueCertificates({
  templates,
  batches,
  candidates,
  canIssue,
}: {
  templates: CertificateTemplate[]
  batches: { id: string; code: string }[]
  candidates: Candidate[]
  canIssue: boolean
}) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [templateId, setTemplateId] = useState(templates[0]?.id ?? "")
  const [batchId, setBatchId] = useState(batches[0]?.id ?? "")
  const [selected, setSelected] = useState<string[]>([])
  const [issued, setIssued] = useState<Record<string, string>>({})
  const [preview, setPreview] = useState<CertificateData | null>(null)
  const t = templates.find((x) => x.id === templateId)

  if (!t || !batches.length)
    return (
      <EmptyState
        icon={Award}
        title={!t ? "No active certificate template" : "No students to certify"}
        description={
          !t
            ? "Create a template and turn it on under Certificate templates."
            : "Students on running batches appear here."
        }
      />
    )

  const rows = candidates
    .filter((c) => c.batchId === batchId)
    .map((c) => {
      const has = issued[`${templateId}:${c.studentId}`] ?? c.issued[templateId]
      const eligible =
        (!t.needResults || c.results.ok) &&
        (!t.needAttendance || c.attendance.ok) &&
        (!t.needFees || c.fees.ok)
      return { ...c, has, eligible }
    })
  const pickable = rows.filter((r) => r.eligible && !r.has)

  const dataFor = (c: Candidate, number: string): CertificateData => ({
    number,
    studentName: c.name,
    studentId: c.studentNo,
    fatherName: c.fatherName,
    course: c.course,
    programme: c.programme,
    award: c.award ?? undefined,
    credits: c.credits,
    batch: c.batch,
    issued: campusToday(),
  })

  function issue() {
    start(async () => {
      const r = await issueCertificates({ templateId, studentIds: selected })
      if (!r.ok) return void toast.error(r.error)
      const next = { ...issued }
      for (const x of r.data.issued)
        next[`${templateId}:${x.studentId}`] = x.number
      setIssued(next)
      const n = r.data.issued.length
      toast.success(`${n} certificate${n === 1 ? "" : "s"} issued`, {
        description: r.data.skipped.length
          ? `${r.data.skipped.length} skipped: ${r.data.skipped
              .map((x) => x.reason)
              .join("; ")}`
          : "Students can download them from their portal.",
      })
      setSelected([])
      router.refresh()
    })
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Select
          value={templateId}
          items={templates.map((x) => ({ value: x.id, label: x.name }))}
          onValueChange={(v) => {
            if (v) {
              setTemplateId(v)
              setSelected([])
            }
          }}
        >
          <SelectTrigger className="w-60" aria-label="Template">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {templates.map((x) => (
              <SelectItem key={x.id} value={x.id}>
                {x.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={batchId}
          items={batches.map((b) => ({ value: b.id, label: b.code }))}
          onValueChange={(v) => {
            if (v) {
              setBatchId(v)
              setSelected([])
            }
          }}
        >
          <SelectTrigger className="w-52" aria-label="Batch">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {batches.map((b) => (
              <SelectItem key={b.id} value={b.id}>
                {b.code}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          className="ml-auto"
          disabled={!canIssue || pending || !selected.length}
          onClick={issue}
        >
          <Award /> Issue {selected.length || ""} certificate
          {selected.length === 1 ? "" : "s"}
        </Button>
      </div>

      <Card className="gap-0 py-0">
        <div className="border-b p-4 text-sm text-muted-foreground">
          {pickable.length} of {rows.length} students can get “{t.name}” now.
        </div>
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead className="w-10">
                <Checkbox
                  checked={
                    pickable.length > 0 &&
                    pickable.every((r) => selected.includes(r.studentId))
                  }
                  disabled={!pickable.length}
                  onCheckedChange={(c) =>
                    setSelected(c ? pickable.map((r) => r.studentId) : [])
                  }
                  aria-label="Select all eligible"
                />
              </TableHead>
              <TableHead>Student</TableHead>
              <TableHead>Results</TableHead>
              <TableHead>Attendance</TableHead>
              <TableHead>Fees</TableHead>
              <TableHead>Certificate</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.studentId}>
                <TableCell>
                  <Checkbox
                    checked={selected.includes(r.studentId)}
                    disabled={!r.eligible || !!r.has}
                    onCheckedChange={(c) =>
                      setSelected((s) =>
                        c
                          ? [...s, r.studentId]
                          : s.filter((x) => x !== r.studentId),
                      )
                    }
                    aria-label={`Select ${r.name}`}
                  />
                </TableCell>
                <TableCell>
                  <PersonCell
                    name={r.name}
                    sub={r.studentNo}
                    href={`/admin/students/${r.studentId}`}
                  />
                </TableCell>
                <TableCell>
                  <CheckCell check={r.results} required={t.needResults} />
                </TableCell>
                <TableCell>
                  <CheckCell check={r.attendance} required={t.needAttendance} />
                </TableCell>
                <TableCell>
                  <CheckCell check={r.fees} required={t.needFees} />
                </TableCell>
                <TableCell>
                  {r.has ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="font-mono text-xs"
                      onClick={() => setPreview(dataFor(r, r.has!))}
                    >
                      <Eye /> {r.has}
                    </Button>
                  ) : (
                    <StatusBadge
                      status={r.eligible ? "Eligible" : "Not yet"}
                      tone={r.eligible ? "success" : "neutral"}
                    />
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      <Dialog open={!!preview} onOpenChange={(o) => !o && setPreview(null)}>
        <DialogContent className="sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>Certificate {preview?.number}</DialogTitle>
          </DialogHeader>
          {preview && <CertificateView template={t} data={preview} />}
        </DialogContent>
      </Dialog>
    </>
  )
}
