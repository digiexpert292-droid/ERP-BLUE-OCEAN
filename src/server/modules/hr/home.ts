import "server-only"
import { z } from "zod"
import type { ContractRow } from "@/lib/hr-rules"
import { addDays, campusToday } from "@/lib/time"
import { adminDelete } from "@/server/actions/admin-delete"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import { canDo, requirePermission } from "@/server/guards/guards"
import { parseKey, type ParsedKey } from "@/server/storage/rules"
import { deleteFile } from "@/server/storage/storage"
import { listContracts } from "./contracts"
import { dateOf, isoDay, loadPeople } from "./people"
import { payrollRuns, type RunSummary } from "./payroll"

// The HR home, the approvals inbox entries and staff documents.

export type HrHome = {
  headcount: number
  staff: number
  trainers: number
  presentToday: number
  onLeaveToday: number
  pendingLeave: number
  contractsEnding: ContractRow[]
  latestRun: RunSummary | null
  byDepartment: { department: string; count: number }[]
  awayToday: { name: string; type: string; to: string }[]
}

export async function hrHome(ctx: Context): Promise<HrHome> {
  await requirePermission(ctx, "staff", "view")
  const today = campusToday()
  const day = dateOf(today)
  const [people, present, away, pendingLeave, contracts] = await Promise.all([
    loadPeople(ctx.db),
    ctx.db.staffAttendance.count({
      where: { date: day, status: { in: ["PRESENT", "LATE", "HALF_DAY"] } },
    }),
    ctx.db.leaveRequest.findMany({
      where: {
        status: "APPROVED",
        fromDate: { lte: day },
        toDate: { gte: day },
      },
      select: { userId: true, type: true, toDate: true },
    }),
    ctx.db.leaveRequest.count({ where: { status: "PENDING" } }),
    listContracts(ctx),
  ])
  const runs = ctx.modules.has("payroll") ? await payrollRuns(ctx) : []
  const departments = new Map<string, number>()
  for (const p of people)
    departments.set(p.department, (departments.get(p.department) ?? 0) + 1)
  return {
    headcount: people.length,
    staff: people.filter((p) => p.kind === "Staff").length,
    trainers: people.filter((p) => p.kind === "Trainer").length,
    presentToday: present,
    onLeaveToday: away.length,
    pendingLeave,
    contractsEnding: contracts.filter(
      (c) => c.state === "Ending soon" || c.state === "Expired",
    ),
    latestRun: runs[0] ?? null,
    byDepartment: [...departments]
      .map(([department, count]) => ({ department, count }))
      .sort((a, b) => b.count - a.count),
    awayToday: away.map((l) => ({
      name: people.find((p) => p.id === l.userId)?.name ?? "—",
      type: l.type.charAt(0) + l.type.slice(1).toLowerCase(),
      to: isoDay(l.toDate),
    })),
  }
}

/** Approvals inbox entries for HR; each shows only with the matching permission. */
export async function deskHr(
  ctx: Context,
): Promise<{ label: string; count: number; href: string }[]> {
  if (!ctx.viewer || !ctx.modules.has("hr")) return []
  const items: { label: string; count: number; href: string }[] = []
  if (await canDo(ctx, "staff", "full")) {
    items.push({
      label: "Leave requests",
      count: await ctx.db.leaveRequest.count({ where: { status: "PENDING" } }),
      href: "/admin/hr/leave",
    })
    if (ctx.modules.has("payroll"))
      items.push({
        label: "Payroll to approve",
        count: await ctx.db.payrollRun.count({ where: { status: "DRAFT" } }),
        href: "/admin/finance/payroll",
      })
  }
  if (await canDo(ctx, "staff", "view")) {
    const today = campusToday()
    const latest = await ctx.db.contract.findMany({
      orderBy: [{ startDate: "desc" }, { createdAt: "desc" }],
      select: { userId: true, endDate: true },
    })
    const seen = new Set<string>()
    let ending = 0
    for (const c of latest) {
      if (seen.has(c.userId)) continue
      seen.add(c.userId)
      const end = c.endDate ? isoDay(c.endDate) : null
      if (end && end >= today && end <= addDays(today, 30)) ending++
    }
    items.push({
      label: "Contracts ending in 30 days",
      count: ending,
      href: "/admin/hr/contracts",
    })
  }
  return items
}

// ---------- Staff documents ----------

export type DocumentLabel = "Pending" | "Verified" | "Rejected"

export type StaffDocumentRow = {
  id: string
  personName: string
  personKind: "Staff" | "Trainer"
  department: string
  title: string
  status: DocumentLabel
  uploadedOn: string
  fileKey: string
}

const docLabel: Record<string, DocumentLabel> = {
  PENDING: "Pending",
  VERIFIED: "Verified",
  REJECTED: "Rejected",
}

/** Documents of staff and trainers. Needs "staff" view. */
export async function staffDocuments(
  ctx: Context,
): Promise<StaffDocumentRow[]> {
  await requirePermission(ctx, "staff", "view")
  const rows = await ctx.db.document.findMany({
    where: { OR: [{ staffId: { not: null } }, { trainerId: { not: null } }] },
    orderBy: { uploadedAt: "desc" },
    include: {
      staff: { select: { name: true, department: true } },
      trainer: { select: { name: true } },
    },
  })
  return rows.map((d) => ({
    id: d.id,
    personName: d.staff?.name ?? d.trainer?.name ?? "—",
    personKind: d.staff ? "Staff" : "Trainer",
    department: d.staff?.department ?? "Academics",
    title: d.title,
    status: docLabel[d.status]!,
    uploadedOn: isoDay(d.uploadedAt),
    fileKey: d.fileUrl,
  }))
}

/** People a document can be filed for. Needs "staff" view. */
export async function documentOwners(ctx: Context) {
  await requirePermission(ctx, "staff", "view")
  const [staff, trainers] = await Promise.all([
    ctx.db.staffMember.findMany({
      where: { status: { not: "INACTIVE" } },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    ctx.db.trainer.findMany({
      where: { status: { not: "INACTIVE" } },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ])
  return [
    ...staff.map((s) => ({ value: `staff:${s.id}`, label: s.name })),
    ...trainers.map((t) => ({
      value: `trainer:${t.id}`,
      label: `${t.name} (trainer)`,
    })),
  ]
}

export const staffDocumentSchema = z
  .object({
    staffId: z.string().min(1).optional(),
    trainerId: z.string().min(1).optional(),
    title: z.string().trim().min(2, "Name the document.").max(120),
    fileKey: z.string().min(1).max(255),
  })
  .refine((v) => !!v.staffId !== !!v.trainerId, {
    message: "Choose one person.",
    path: ["staffId"],
  })

/** Files an uploaded document for a staff member or trainer. Needs "staff" full. */
export function uploadStaffDocumentFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return runAction(
    ctx,
    {
      input: staffDocumentSchema,
      module: "hr",
      permission: { module: "staff", level: "full" },
      audit: (input, r) => ({
        action: "create",
        module: "staff",
        recordType: "document",
        recordId: r.id,
        summary: `Staff document uploaded: ${input.title}`,
      }),
    },
    async ({ tx }, input) => {
      const key = parseKey(input.fileKey)
      if (
        !key ||
        key.tenantId !== ctx.tenantId ||
        key.area !== "staff-document"
      )
        throw new ActionError("Upload the file again.")
      const owner = input.staffId
        ? await tx.staffMember.findFirst({
            where: { id: input.staffId },
            select: { id: true },
          })
        : await tx.trainer.findFirst({
            where: { id: input.trainerId },
            select: { id: true },
          })
      if (!owner) throw new ActionError("This person no longer exists.")
      return tx.document.create({
        data: {
          tenantId: ctx.tenantId,
          title: input.title,
          fileUrl: input.fileKey,
          staffId: input.staffId ?? null,
          trainerId: input.trainerId ?? null,
        },
        select: { id: true },
      })
    },
    raw,
  )
}

export const documentDecisionSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["VERIFIED", "REJECTED"]),
})

const ofPerson = {
  OR: [{ staffId: { not: null } }, { trainerId: { not: null } }],
}

/** HR marks a staff document checked, or rejected. Needs "staff" full. */
export function decideStaffDocumentFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return runAction(
    ctx,
    {
      input: documentDecisionSchema,
      module: "hr",
      permission: { module: "staff", level: "full" },
      audit: (input, r: { id: string; title: string }) => ({
        action: "update",
        module: "staff",
        recordType: "document",
        recordId: r.id,
        summary: `Staff document ${input.status === "VERIFIED" ? "verified" : "rejected"}: ${r.title}`,
      }),
    },
    async ({ tx }, input) => {
      const doc = await tx.document.findFirst({
        where: { id: input.id, ...ofPerson },
        select: { id: true, title: true },
      })
      if (!doc) throw new ActionError("This document no longer exists.")
      await tx.document.update({
        where: { id: doc.id },
        data: { status: input.status },
      })
      return doc
    },
    raw,
  )
}

/** Deletes a staff document and its file. Admins only. */
export async function deleteStaffDocumentFor(ctx: Context, raw: unknown) {
  let key = ""
  const r = await adminDelete(
    {
      module: "hr",
      permission: "staff",
      recordType: "document",
      what: "Staff document",
    },
    async ({ tx }, id) => {
      const doc = await tx.document.findFirst({
        where: { id, ...ofPerson },
        select: { title: true, fileUrl: true },
      })
      if (!doc) throw new ActionError("This document no longer exists.")
      await tx.document.delete({ where: { id } })
      key = doc.fileUrl
      return doc.title
    },
  )(ctx, raw)
  if (r.ok && key) await deleteFile(key)
  return r
}

/**
 * Who may read a staff document or a signed contract: "staff" full, or the
 * person it belongs to.
 */
export async function canReadStaffFile(
  ctx: Context,
  file: ParsedKey,
): Promise<boolean> {
  if (!ctx.viewer || !ctx.modules.has("hr")) return false
  if (await canDo(ctx, "staff", "full")) return true
  const me = ctx.viewer.membershipId
  const [doc, contract] = await Promise.all([
    ctx.db.document.findFirst({
      where: {
        fileUrl: file.key,
        OR: [{ staff: { userId: me } }, { trainer: { userId: me } }],
      },
      select: { id: true },
    }),
    ctx.db.contract.findFirst({
      where: { fileUrl: file.key, userId: me },
      select: { id: true },
    }),
  ])
  return !!doc || !!contract
}
