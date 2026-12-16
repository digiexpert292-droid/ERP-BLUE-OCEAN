"use server"

import { updateTag } from "next/cache"
import { tenantTag } from "@/lib/tenant-server"
import type { ActionResult } from "@/server/actions/define-action"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import { logoError } from "@/server/storage/rules"
import { deleteFile, uploadFile } from "@/server/storage/storage"
import { saveBrandingFor, saveLogoFor } from "./branding"
import { saveInstituteFor } from "./institute"

/** Settings › Branding save. Refreshes the cached institute once it commits. */
export async function saveBranding(
  raw: unknown,
): Promise<ActionResult<{ slug: string }>> {
  const result = await saveBrandingFor(await getContext(), raw)
  if (result.ok) updateTag(tenantTag(result.data.slug))
  return result
}

/**
 * Settings › Branding logo: uploads the image, puts it in place and removes
 * the old one. With no file, the default logo comes back.
 */
export async function saveLogo(
  form: FormData,
): Promise<ActionResult<{ logo: string }>> {
  const ctx = await getContext()
  const file = form.get("file")
  let logoKey: string | null = null
  if (file instanceof File) {
    if (!(await canDo(ctx, "settings", "full")))
      return { ok: false, error: "You don't have permission to do this." }
    const error = logoError(file)
    if (error) return { ok: false, error }
    logoKey = (await uploadFile(ctx, { area: "brand", file })).key
  }
  const result = await saveLogoFor(ctx, { logoKey })
  if (!result.ok) {
    if (logoKey) await deleteFile(logoKey)
    return result
  }
  updateTag(tenantTag(result.data.slug))
  if (result.data.oldKey) await deleteFile(result.data.oldKey)
  return { ok: true, data: { logo: result.data.logo } }
}

/** Settings › Institute save. */
export async function saveInstitute(
  raw: unknown,
): Promise<ActionResult<{ slug: string }>> {
  const result = await saveInstituteFor(await getContext(), raw)
  if (result.ok) updateTag(tenantTag(result.data.slug))
  return result
}
