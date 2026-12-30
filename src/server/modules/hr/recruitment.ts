import "server-only"
import { adminDelete } from "@/server/actions/admin-delete"
import { format } from "date-fns"
import { z } from "zod"
import {
  applicantStages,
  stageError,
  type ApplicantStage,
} from "@/lib/hr-rules"
import { campusToday } from "@/lib/time"
import { phone, staffDepartments } from "@/lib/validators/people"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import { requirePermission } from "@/server/guards/guards"

// Recruitment: job posts and their applicants, who move one stage at a time
// to Hired or Rejected. A hired applicant is then added as staff or a trainer
// the usual way. Permission row: "staff".

export const jobTypes = ["Full-time", "Part-time", "Visiting"] as const
export type JobTypeLabel = (typeof jobTypes)[number]

const jobTypeLabel = {
  FULL_TIME: "Full-time",
  PART_TIME: "Part-time",
  VISITING: "Visiting",
} as const satisfies Record<string, JobTypeLabel>
const fromJobType = {
  "Full-time": "FULL_TIME",
  "Part-time": "PART_TIME",
  Visiting: "VISITING",
} as const

const stageLabel = {
  APPLIED: "Applied",
  SHORTLISTED: "Shortlisted",
  INTERVIEW: "Interview",
  OFFER: "Offer",
  HIRED: "Hired",
  REJECTED: "Rejected",
} as const satisfies Record<string, ApplicantStage>
const fromStage = Object.fromEntries(
  Object.entries(stageLabel).map(([k, v]) => [v, k]),
) as Record<ApplicantStage, keyof typeof stageLabel>

const isoDay = (d: Date) => d.toISOString().slice(0, 10)
const dayLabel = (d: Date) =>
  format(
    new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()),
    "dd MMM yyyy",
  )

export type JobRow = {
  id: string
  title: string
  department: string
  type: JobTypeLabel
  /** ISO date for the edit form. */
  closesOn: string
  closes: string
  status: "Open" | "Closed"
  /** Open past its closing date. */
  overdue: boolean
  applicants: number
  hired: number
}

export type ApplicantRow = {
  id: string
  jobId: string
  job: string
  name: string
  email: string
  phone: string
  applied: string
  stage: ApplicantStage
  notes: { at: string; by: string; note: string; score: number | null }[]
}

export type RecruitmentView = { jobs: JobRow[]; applicants: ApplicantRow[] }

export async function recruitment(ctx: Context): Promise<RecruitmentView> {
  await requirePermission(ctx, "staff", "view")
  const today = campusToday()
  const [jobs, applicants] = await Promise.all([
    ctx.db.jobPost.findMany({
      orderBy: [{ status: "asc" }, { closesOn: "asc" }],
      include: { applicants: { select: { stage: true } } },
    }),
    ctx.db.applicant.findMany({
      orderBy: { appliedOn: "desc" },
      include: {
        job: { select: { title: true } },
        notes: { orderBy: { at: "desc" } },
      },
    }),
  ])
  const authorIds = [
    ...new Set(applicants.flatMap((a) => a.notes.map((n) => n.authorId))),
  ]
  const authors = new Map(
    (
      await ctx.db.user.findMany({
        where: { id: { in: authorIds } },
        select: { id: true, name: true },
      })
    ).map((u) => [u.id, u.name]),
  )
  return {
    jobs: jobs.map((j) => ({
      id: j.id,
      title: j.title,
      department: j.department,
      type: jobTypeLabel[j.type],
      closesOn: isoDay(j.closesOn),
      closes: dayLabel(j.closesOn),
      status: j.status === "OPEN" ? "Open" : "Closed",
      overdue: j.status === "OPEN" && isoDay(j.closesOn) < today,
      applicants: j.applicants.length,
      hired: j.applicants.filter((a) => a.stage === "HIRED").length,
    })),
    applicants: applicants.map((a) => ({
      id: a.id,
      jobId: a.jobId,
      job: a.job.title,
      name: a.name,
      email: a.email,
      phone: a.phone,
      applied: dayLabel(a.appliedOn),
      stage: stageLabel[a.stage],
      notes: a.notes.map((n) => ({
        at: format(n.at, "dd MMM yyyy"),
        by: authors.get(n.authorId) ?? "HR",
        note: n.note,
        score: n.score,
      })),
    })),
  }
}

const write = {
  module: "hr" as const,
  permission: { module: "staff" as const, level: "full" as const },
}

export const jobSchema = z.object({
  /** Empty for a new post. */
  id: z.string(),
  title: z.string().trim().min(3, "Enter the job title").max(120),
  department: z.enum(staffDepartments, "Choose a department"),
  type: z.enum(jobTypes, "Choose the job type"),
  closesOn: z.iso.date("Choose the closing date"),
  open: z.boolean(),
})
export type JobValues = z.infer<typeof jobSchema>

/** Adds a job post, or edits one (closing or reopening it too). */
export function saveJobFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: jobSchema,
      audit: (input, r) => ({
        action: input.id ? "update" : "create",
        module: "staff",
        recordType: "job_post",
        recordId: r.id,
        summary: `Job post ${input.id ? "updated" : "added"}: ${input.title}`,
      }),
    },
    async ({ tx, tenantId }, input) => {
      if (!input.id && input.closesOn < campusToday())
        throw new ActionError("The closing date has already passed.", {
          closesOn: ["Choose today or a later date"],
        })
      const data = {
        title: input.title,
        department: input.department,
        type: fromJobType[input.type],
        closesOn: new Date(input.closesOn),
        status: input.open ? ("OPEN" as const) : ("CLOSED" as const),
      }
      if (!input.id)
        return tx.jobPost.create({
          data: { tenantId, ...data },
          select: { id: true },
        })
      const job = await tx.jobPost.findFirst({
        where: { id: input.id },
        select: { id: true },
      })
      if (!job) throw new ActionError("This job post no longer exists.")
      return tx.jobPost.update({
        where: { id: job.id },
        data,
        select: { id: true },
      })
    },
    raw,
  )
}

export const applicantSchema = z.object({
  jobId: z.string().min(1, "Choose the job"),
  name: z.string().trim().min(3, "Enter the full name").max(120),
  email: z.email("Enter a valid email").trim().toLowerCase().max(191),
  phone,
})

/** Adds an applicant to an open job post, at Applied. */
export function addApplicantFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: applicantSchema,
      audit: (input, r) => ({
        action: "create",
        module: "staff",
        recordType: "applicant",
        recordId: r.id,
        summary: `Applicant added: ${input.name}`,
      }),
    },
    async ({ tx, tenantId }, input) => {
      const job = await tx.jobPost.findFirst({
        where: { id: input.jobId },
        select: { status: true },
      })
      if (!job) throw new ActionError("This job post no longer exists.")
      if (job.status !== "OPEN")
        throw new ActionError("This job post is closed. Reopen it first.")
      const twice = await tx.applicant.findFirst({
        where: {
          jobId: input.jobId,
          email: { equals: input.email, mode: "insensitive" },
        },
        select: { id: true },
      })
      if (twice)
        throw new ActionError("This person has already applied for this job.", {
          email: ["Already applied for this job"],
        })
      return tx.applicant.create({
        data: {
          tenantId,
          jobId: input.jobId,
          name: input.name,
          email: input.email,
          phone: input.phone,
          appliedOn: new Date(campusToday()),
        },
        select: { id: true },
      })
    },
    raw,
  )
}

export const moveSchema = z.object({
  id: z.string().min(1),
  stage: z.enum(applicantStages),
  note: z.string().trim().max(1000),
  /** Interview score 1–5; 0 for none. */
  score: z.number().int().min(0).max(5),
})

/** Moves an applicant to the next stage or Rejected, with an optional note. */
export function moveApplicantFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: moveSchema,
      audit: (input) => ({
        action: "update",
        module: "staff",
        recordType: "applicant",
        recordId: input.id,
        summary: `Applicant moved to ${input.stage}`,
      }),
    },
    async ({ tx, tenantId }, input) => {
      const applicant = await tx.applicant.findFirst({
        where: { id: input.id },
        select: { id: true, stage: true },
      })
      if (!applicant) throw new ActionError("This applicant no longer exists.")
      const problem = stageError(stageLabel[applicant.stage], input.stage)
      if (problem) throw new ActionError(problem)
      await tx.applicant.update({
        where: { id: applicant.id },
        data: { stage: fromStage[input.stage] },
      })
      if (input.note || input.score)
        await tx.applicantNote.create({
          data: {
            tenantId,
            applicantId: applicant.id,
            authorId: ctx.viewer!.membershipId,
            note: input.note || `Moved to ${input.stage}`,
            score: input.score || null,
          },
        })
      return { id: applicant.id }
    },
    raw,
  )
}

/** Deletes a job post nobody has applied to. */
export const deleteJobFor = adminDelete(
  {
    module: "hr",
    permission: "staff",
    recordType: "job_post",
    what: "Job post",
  },
  async ({ tx }, id) => {
    const found = await tx.jobPost.findFirst({
      where: { id },
      select: { title: true, _count: { select: { applicants: true } } },
    })
    if (!found) throw new ActionError("This job post no longer exists.")
    if (found._count.applicants)
      throw new ActionError(
        "This job post has applicants, so it can't be deleted. Edit it and close it instead.",
      )
    await tx.jobPost.delete({ where: { id } })
    return found.title
  },
)
