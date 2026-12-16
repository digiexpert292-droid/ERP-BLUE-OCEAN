import "server-only"
import { z } from "zod"
import { PRODUCT } from "@/lib/product"
import type { TenantBranding, TenantSettings } from "@/lib/tenancy"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import { brandFileUrl, brandKeyFrom, parseKey } from "@/server/storage/rules"

// Settings › Branding: the institute's names, accent colour, address and logo.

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

const logoSchema = z.object({ logoKey: z.string().nullable() })

/**
 * Puts an uploaded logo in place (a key from the "brand" area), or the
 * default logo back when the key is null. Returns the old logo's key so the
 * caller can delete that file once this has committed.
 */
export function saveLogoFor(
  ctx: Context,
  raw: unknown,
): Promise<
  ActionResult<{ slug: string; logo: string; oldKey: string | null }>
> {
  return runAction(
    ctx,
    {
      input: logoSchema,
      module: "core",
      permission: { module: "settings", level: "full" },
      audit: (input) => ({
        action: "update",
        module: "settings",
        recordType: "tenant",
        recordId: ctx.tenantId,
        summary: input.logoKey ? "Logo uploaded" : "Logo removed",
      }),
    },
    async ({ tx, tenantId }, input) => {
      if (input.logoKey) {
        const key = parseKey(input.logoKey)
        if (!key || key.tenantId !== tenantId || key.area !== "brand")
          throw new ActionError("Upload the logo again.")
      }
      const current = await tx.tenant.findUniqueOrThrow({
        where: { id: tenantId },
        select: { branding: true },
      })
      const branding = current.branding as TenantBranding
      const logo = input.logoKey ? brandFileUrl(input.logoKey) : PRODUCT.icon
      const saved = await tx.tenant.update({
        where: { id: tenantId },
        data: { branding: { ...branding, logo } },
        select: { slug: true },
      })
      return { slug: saved.slug, logo, oldKey: brandKeyFrom(branding.logo) }
    },
    raw,
  )
}
