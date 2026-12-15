import "server-only"
import { z } from "zod"
import type { TenantBranding, TenantSettings } from "@/lib/tenancy"
import { runAction, type ActionResult } from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"

// Settings › Institute: names, contact details, the student ID prefix and
// the bank account printed on fee challans.

const text = (max: number) => z.string().trim().max(max)

export const instituteSchema = z
  .object({
    name: text(80).min(1, "Enter the display name."),
    legalName: text(120),
    address: text(200),
    phone: text(30),
    email: z.union([z.literal(""), z.email("Enter a valid email.")]),
    website: text(120),
    portal: text(120),
    studentIdPrefix: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9-]{0,8}$/, "Use up to 8 letters, digits or dashes."),
    bankTitle: text(120),
    bankName: text(120),
    iban: text(40),
    officeStart: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Choose the start time."),
    officeEnd: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Choose the end time."),
    graceMinutes: z.coerce
      .number("Enter the grace minutes.")
      .int("Enter whole minutes.")
      .min(0, "Grace can't be negative.")
      .max(120, "Up to 120 minutes."),
  })
  .refine((v) => v.officeEnd > v.officeStart, {
    message: "The office must close after it opens.",
    path: ["officeEnd"],
  })

export type InstituteInput = z.infer<typeof instituteSchema>

/** Saves Settings › Institute for the context's institute. */
export function saveInstituteFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ slug: string }>> {
  return runAction(
    ctx,
    {
      input: instituteSchema,
      module: "core",
      permission: { module: "settings", level: "full" },
      audit: (input) => ({
        action: "update",
        module: "settings",
        recordType: "tenant",
        recordId: ctx.tenantId,
        summary: "Institute details updated",
        changes: input,
      }),
    },
    async ({ tx, tenantId }, input) => {
      const current = await tx.tenant.findUniqueOrThrow({
        where: { id: tenantId },
        select: { branding: true, settings: true },
      })
      const branding: TenantBranding = {
        ...(current.branding as TenantBranding),
        displayName: input.name,
        legalName: input.legalName,
      }
      const settings: TenantSettings = {
        ...(current.settings as TenantSettings),
        address: input.address,
        phone: input.phone,
        supportEmail: input.email,
        website: input.website,
        portalUrl: input.portal,
        studentIdPrefix: input.studentIdPrefix,
        bank:
          input.bankTitle || input.bankName || input.iban
            ? { title: input.bankTitle, bank: input.bankName, iban: input.iban }
            : undefined,
        officeHours: {
          start: input.officeStart,
          end: input.officeEnd,
          graceMinutes: input.graceMinutes,
        },
      }
      const saved = await tx.tenant.update({
        where: { id: tenantId },
        data: { branding, settings },
        select: { slug: true },
      })
      return { slug: saved.slug }
    },
    raw,
  )
}
