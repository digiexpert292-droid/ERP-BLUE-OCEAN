import "server-only"
import { z } from "zod"
import { PRODUCT } from "@/lib/product"
import type { TenantBranding } from "@/lib/tenancy"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import { brandFileUrl, brandKeyFrom, parseKey } from "@/server/storage/rules"

// Settings › Institute: the institute's logo.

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
