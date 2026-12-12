import "server-only"
import { z } from "zod"
import type { TenantBranding, TenantSettings } from "@/lib/tenancy"
import { runAction, type ActionResult } from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"

// Settings › Branding: the institute's names, accent colour and address.
// The logo stays as it is until file uploads exist (R2, B6).

const text = (max: number) => z.string().trim().max(max)

export const brandingSchema = z.object({
  displayName: text(80).min(1, "Enter the display name."),
  legalName: text(120),
  wordmark: text(30).toUpperCase(),
  tagline: text(120),
  subline: text(160),
  accent: z.enum(["navy", "ocean", "teal", "emerald", "violet"]),
  address: text(200),
})

export type BrandingInput = z.infer<typeof brandingSchema>

/** Saves the branding for the context's institute. */
export function saveBrandingFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ slug: string }>> {
  return runAction(
    ctx,
    {
      input: brandingSchema,
      module: "core",
      permission: { module: "settings", level: "full" },
      audit: (input) => ({
        action: "update",
        module: "settings",
        recordType: "tenant",
        recordId: ctx.tenantId,
        summary: "Branding updated",
        changes: input,
      }),
    },
    async ({ tx, tenantId }, input) => {
      const current = await tx.tenant.findUniqueOrThrow({
        where: { id: tenantId },
        select: { branding: true, settings: true },
      })
      const { address, ...names } = input
      const branding: TenantBranding = {
        ...(current.branding as TenantBranding),
        ...names,
      }
      const settings: TenantSettings = {
        ...(current.settings as TenantSettings),
        address,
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
