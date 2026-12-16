"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Briefcase, Loader2, Pencil, Plus, UserPlus } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldLabel } from "@/components/ui/field"
import { Label } from "@/components/ui/label"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { ChoiceField, InputField } from "@/components/shared/choice-field"
import { EmptyState } from "@/components/shared/empty-state"
import { SectionTitle } from "@/components/shared/info-list"
import { StatusBadge, type StatusTone } from "@/components/shared/status-badge"
import { nextStage, type ApplicantStage } from "@/lib/hr-rules"
import { campusToday } from "@/lib/time"
import { cn } from "@/lib/utils"
import { staffDepartments } from "@/lib/validators/people"
import type { ActionResult } from "@/server/actions/define-action"
import {
  addApplicant,
  moveApplicant,
  saveJob,
} from "@/server/modules/hr/actions"
import type {
  ApplicantRow,
  JobRow,
  JobTypeLabel,
  RecruitmentView,
} from "@/server/modules/hr/recruitment"

const stageTone: Record<ApplicantStage, StatusTone> = {
  Applied: "neutral",
  Shortlisted: "info",
  Interview: "info",
  Offer: "warning",
  Hired: "success",
  Rejected: "danger",
}

const jobTypes: JobTypeLabel[] = ["Full-time", "Part-time", "Visiting"]

type Errors = Record<string, string[] | undefined>

/** Runs a save, shows its error or success, and refreshes the page. */
function useSave() {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [errors, setErrors] = useState<Errors>({})
  const run = (
    save: () => Promise<ActionResult<unknown>>,
    done: string,
    onDone: () => void,
  ) =>
    start(async () => {
      const result = await save()
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {})
        toast.error(result.error)
        return
      }
      setErrors({})
      toast.success(done)
      onDone()
      router.refresh()
    })
  return { pending, errors, setErrors, run }
}

function JobDialog({
  job,
  onClose,
}: {
  job: JobRow | null
  onClose: () => void
}) {
  const [title, setTitle] = useState(job?.title ?? "")
  const [department, setDepartment] = useState<string>(
    job?.department ?? staffDepartments[0],
  )
  const [type, setType] = useState<string>(job?.type ?? "Full-time")
  const [closesOn, setClosesOn] = useState(job?.closesOn ?? "")
  const [open, setOpen] = useState(job ? job.status === "Open" : true)
  const s = useSave()
  const save = () =>
    s.run(
      () =>
        saveJob({ id: job?.id ?? "", title, department, type, closesOn, open }),
      job ? "Job post updated" : "Job post added",
      onClose,
    )

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{job ? "Edit job post" : "New job post"}</DialogTitle>
          <DialogDescription>
            Applicants can be added while the post is open.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <InputField
            id="job-title"
            label="Job title"
            value={title}
            onChange={setTitle}
            error={s.errors.title?.[0]}
            placeholder="Visiting trainer – Computing"
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <ChoiceField
              id="job-department"
              label="Department"
              value={department}
              options={[...staffDepartments]}
              onChange={setDepartment}
            />
            <ChoiceField
              id="job-type"
              label="Type"
              value={type}
              options={jobTypes}
              onChange={setType}
            />
          </div>
          <InputField
            id="job-closes"
            label="Closes on"
            type="date"
            min={job ? undefined : campusToday()}
            value={closesOn}
            onChange={setClosesOn}
            error={s.errors.closesOn?.[0]}
          />
          {job && (
            <Label className="flex items-center gap-2 font-normal">
              <Checkbox
                checked={open}
                onCheckedChange={(v) => setOpen(v === true)}
              />
              Open for applicants
            </Label>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={s.pending} onClick={save}>
            {s.pending && <Loader2 className="animate-spin" />}
            {job ? "Save changes" : "Add job post"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function ApplicantDialog({
  jobs,
  onClose,
}: {
  jobs: JobRow[]
  onClose: () => void
}) {
  const [jobId, setJobId] = useState(jobs[0]?.id ?? "")
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [phone, setPhone] = useState("")
  const s = useSave()
  const save = () =>
    s.run(
      () => addApplicant({ jobId, name, email, phone }),
      "Applicant added",
      onClose,
    )

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add applicant</DialogTitle>
          <DialogDescription>
            They start at Applied and move one stage at a time.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <ChoiceField
            id="applicant-job"
            label="Job"
            value={jobId}
            options={jobs.map((j) => ({ value: j.id, label: j.title }))}
            onChange={setJobId}
          />
          <InputField
            id="applicant-name"
            label="Full name"
            value={name}
            onChange={setName}
            error={s.errors.name?.[0]}
          />
          <InputField
            id="applicant-email"
            label="Email"
            type="email"
            value={email}
            onChange={setEmail}
            error={s.errors.email?.[0]}
          />
          <InputField
            id="applicant-phone"
            label="Phone"
            inputMode="tel"
            placeholder="03001234567"
            value={phone}
            onChange={setPhone}
            error={s.errors.phone?.[0]}
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={s.pending} onClick={save}>
            {s.pending && <Loader2 className="animate-spin" />}
            Add applicant
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function MoveDialog({
  applicant: a,
  canEdit,
  onClose,
}: {
  applicant: ApplicantRow
  canEdit: boolean
  onClose: () => void
}) {
  const [note, setNote] = useState("")
  const [score, setScore] = useState(0)
  const s = useSave()
  const next = nextStage(a.stage)
  const move = (stage: ApplicantStage) =>
    s.run(
      () => moveApplicant({ id: a.id, stage, note, score }),
      `${a.name}: ${stage}`,
      onClose,
    )

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{a.name}</DialogTitle>
          <DialogDescription>
            {a.job} · {a.email} · {a.phone}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="flex items-center gap-2 text-sm">
            Stage <StatusBadge status={a.stage} tone={stageTone[a.stage]} />
          </div>
          {a.notes.length > 0 && (
            <ul className="grid max-h-48 gap-2 overflow-y-auto text-sm">
              {a.notes.map((n, i) => (
                <li key={i} className="rounded-md border p-2">
                  <p>{n.note}</p>
                  <p className="text-xs text-muted-foreground">
                    {n.by} · {n.at}
                    {n.score ? ` · Score ${n.score}/5` : ""}
                  </p>
                </li>
              ))}
            </ul>
          )}
          {canEdit && next && (
            <>
              {a.stage === "Interview" && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm">Interview score</span>
                  <div
                    role="radiogroup"
                    aria-label="Interview score"
                    className="flex gap-1"
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        role="radio"
                        aria-checked={score === n}
                        onClick={() => setScore(score === n ? 0 : n)}
                        className={cn(
                          "size-8 rounded-md border text-sm tabular-nums transition-colors",
                          score === n
                            ? "border-primary bg-primary text-primary-foreground"
                            : "hover:bg-accent",
                        )}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <Field>
                <FieldLabel htmlFor="move-note">Note (optional)</FieldLabel>
                <Textarea
                  id="move-note"
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Interview feedback, offer details…"
                />
              </Field>
            </>
          )}
        </div>
        <DialogFooter>
          {canEdit && next ? (
            <>
              <Button
                variant="outline"
                className="text-destructive"
                disabled={s.pending}
                onClick={() => move("Rejected")}
              >
                Reject
              </Button>
              <Button disabled={s.pending} onClick={() => move(next)}>
                {s.pending && <Loader2 className="animate-spin" />}
                Move to {next}
              </Button>
            </>
          ) : (
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function RecruitmentBoard({
  view,
  canEdit,
}: {
  view: RecruitmentView
  canEdit: boolean
}) {
  const [editing, setEditing] = useState<JobRow | "new" | null>(null)
  const [adding, setAdding] = useState(false)
  const [moving, setMoving] = useState<ApplicantRow | null>(null)
  const [jobFilter, setJobFilter] = useState("all")
  const openJobs = view.jobs.filter((j) => j.status === "Open")
  const shown =
    jobFilter === "all"
      ? view.applicants
      : view.applicants.filter((a) => a.jobId === jobFilter)

  return (
    <div className="grid gap-8">
      <section>
        <SectionTitle
          title="Job posts"
          action={
            canEdit && (
              <Button onClick={() => setEditing("new")}>
                <Plus /> New job post
              </Button>
            )
          }
        />
        {view.jobs.length ? (
          <Card className="gap-0 py-0">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Closes</TableHead>
                  <TableHead className="text-right">Applicants</TableHead>
                  <TableHead>Status</TableHead>
                  {canEdit && <TableHead className="w-12" />}
                </TableRow>
              </TableHeader>
              <TableBody>
                {view.jobs.map((j) => (
                  <TableRow key={j.id}>
                    <TableCell className="font-medium">{j.title}</TableCell>
                    <TableCell>{j.department}</TableCell>
                    <TableCell>{j.type}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      {j.closes}
                      {j.overdue && (
                        <StatusBadge
                          status="Past date"
                          tone="warning"
                          className="ml-2"
                        />
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {j.applicants}
                      {j.hired > 0 && (
                        <span className="text-muted-foreground">
                          {" "}
                          · {j.hired} hired
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <StatusBadge
                        status={j.status}
                        tone={j.status === "Open" ? "success" : "neutral"}
                      />
                    </TableCell>
                    {canEdit && (
                      <TableCell>
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={`Edit ${j.title}`}
                          onClick={() => setEditing(j)}
                        >
                          <Pencil />
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        ) : (
          <EmptyState
            icon={Briefcase}
            title="No job posts yet"
            description="Add a job post to start collecting applicants."
          />
        )}
      </section>

      <section>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <h2 className="font-semibold">Applicants</h2>
          <div className="flex flex-wrap items-end gap-2">
            {view.jobs.length > 1 && (
              <div className="w-56">
                <ChoiceField
                  id="applicant-filter"
                  label="Job"
                  value={jobFilter}
                  options={[
                    { value: "all", label: "All jobs" },
                    ...view.jobs.map((j) => ({ value: j.id, label: j.title })),
                  ]}
                  onChange={setJobFilter}
                />
              </div>
            )}
            {canEdit && openJobs.length > 0 && (
              <Button variant="outline" onClick={() => setAdding(true)}>
                <UserPlus /> Add applicant
              </Button>
            )}
          </div>
        </div>
        {shown.length ? (
          <Card className="gap-0 py-0">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Job</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Applied</TableHead>
                  <TableHead>Stage</TableHead>
                  <TableHead className="text-right" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {shown.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell>
                      <p className="font-medium">{a.name}</p>
                      <p className="text-xs text-muted-foreground">{a.email}</p>
                    </TableCell>
                    <TableCell>{a.job}</TableCell>
                    <TableCell className="tabular-nums">{a.phone}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      {a.applied}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={a.stage} tone={stageTone[a.stage]} />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setMoving(a)}
                      >
                        {canEdit && nextStage(a.stage) ? "Review" : "Notes"}
                        {a.notes.length > 0 && ` (${a.notes.length})`}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        ) : (
          <EmptyState
            icon={UserPlus}
            title="No applicants yet"
            description={
              openJobs.length
                ? "Add applicants as CVs come in."
                : "Open a job post first, then add applicants."
            }
          />
        )}
      </section>

      {editing && (
        <JobDialog
          job={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
      {adding && (
        <ApplicantDialog jobs={openJobs} onClose={() => setAdding(false)} />
      )}
      {moving && (
        <MoveDialog
          applicant={moving}
          canEdit={canEdit}
          onClose={() => setMoving(null)}
        />
      )}
    </div>
  )
}
