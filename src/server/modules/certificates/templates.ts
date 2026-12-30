import "server-only"
import { adminDelete, canAdminDelete } from "@/server/actions/admin-delete"
import { z } from "zod"
import {
  templateVariables,
  type CertificateTemplate,
  type TemplateAccent,
} from "@/lib/exam-rules"
import type { TenantSettings } from "@/lib/tenancy"
import { ActionError, runAction } from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import { canDo, requirePermission } from "@/server/guards/guards"
import { peekId } from "@/server/ids/next-id"

// Certificate templates: wording, look and the checks a student must meet
// before issue. Issued certificates keep a snapshot, so edits never change them.

type Row = {
  id: string
  name: string
  heading: string
  body: string
  accent: string
  signatories: unknown
  showQr: boolean
  needResults: boolean
  needAttendance: boolean
  needFees: boolean
  active: boolean
}

export function templateFromRow(r: Row): CertificateTemplate {
  return {
    id: r.id,
    name: r.name,
    heading: r.heading,
    body: r.body,
    accent: r.accent as TemplateAccent,
    signatories: r.signatories as CertificateTemplate["signatories"],
    showQr: r.showQr,
    needResults: r.needResults,
    needAttendance: r.needAttendance,
    needFees: r.needFees,
    active: r.active,
  }
}

export async function listTemplates(
  ctx: Context,
): Promise<CertificateTemplate[]> {
  await requirePermission(ctx, "certificates", "view")
  const rows = await ctx.db.certificateTemplate.findMany({
    orderBy: { name: "asc" },
  })
  return rows.map(templateFromRow)
}

/** Institute prefix used on certificate numbers (same as student IDs). */
export async function certificatePrefix(
  db: Pick<Context["db"], "tenant">,
  tenantId: string,
): Promise<string> {
  const t = await db.tenant.findUniqueOrThrow({
    where: { id: tenantId },
    select: { settings: true },
  })
  return (t.settings as TenantSettings).studentIdPrefix ?? ""
}

export async function templatesView(ctx: Context) {
  const [templates, canEdit, canDelete, prefix] = await Promise.all([
    listTemplates(ctx),
    canDo(ctx, "certificates", "full"),
    canAdminDelete(ctx, "certificates"),
    certificatePrefix(ctx.db, ctx.tenantId),
  ])
  const nextNumber = await peekId(ctx.db, ctx.tenantId, "certificate", {
    prefix,
  })
  return { templates, canEdit, canDelete, nextNumber }
}

const known = new Set<string>(templateVariables)

export const templateSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().trim().min(2, "Enter a template name.").max(120),
    heading: z.string().trim().min(2, "Enter a heading.").max(160),
    body: z.string().trim().min(5, "Enter the wording.").max(4000),
    accent: z.enum(["navy", "ocean", "gold"]),
    signatories: z
      .array(
        z.object({
          name: z.string().trim().min(2).max(80),
          role: z.string().trim().min(2).max(80),
        }),
      )
      .min(1, "Add at least one signatory.")
      .max(3, "Up to three signatories."),
    showQr: z.boolean(),
    needResults: z.boolean(),
    needAttendance: z.boolean(),
    needFees: z.boolean(),
    active: z.boolean(),
  })
  .superRefine((v, c) => {
    const unknown = [...v.body.matchAll(/\{\{\s*(\w+)\s*\}\}/g)]
      .map((m) => m[1]!)
      .filter((x) => !known.has(x))
    if (unknown.length)
      c.addIssue({
        code: "custom",
        path: ["body"],
        message: `Unknown variable: {{${unknown[0]}}}.`,
      })
  })

export function saveTemplateFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: templateSchema,
      module: "certificates",
      permission: { module: "certificates", level: "full" },
      audit: (input, r: { id: string; created: boolean }) => ({
        action: r.created ? "create" : "update",
        module: "certificates",
        recordType: "certificate_template",
        recordId: r.id,
        summary: `${r.created ? "Created" : "Updated"} certificate template ${input.name}`,
      }),
    },
    async ({ tx }, { id, ...data }) => {
      if (id) {
        const found = await tx.certificateTemplate.findFirst({
          where: { id },
          select: { id: true },
        })
        if (!found) throw new ActionError("This template no longer exists.")
        await tx.certificateTemplate.update({ where: { id }, data })
        return { id, created: false }
      }
      const row = await tx.certificateTemplate.create({
        data: { ...data, tenantId: ctx.tenantId },
      })
      return { id: row.id, created: true }
    },
    raw,
  )
}

/** Deletes a certificate design no certificate was issued with. */
export const deleteTemplateFor = adminDelete(
  {
    module: "certificates",
    permission: "certificates",
    recordType: "certificate_template",
    what: "Certificate template",
  },
  async ({ tx }, id) => {
    const found = await tx.certificateTemplate.findFirst({
      where: { id },
      select: { name: true, _count: { select: { certificates: true } } },
    })
    if (!found) throw new ActionError("This template no longer exists.")
    if (found._count.certificates)
      throw new ActionError(
        "Certificates were issued with this template, so it can't be deleted. Switch it off instead.",
      )
    await tx.certificateTemplate.delete({ where: { id } })
    return found.name
  },
)
