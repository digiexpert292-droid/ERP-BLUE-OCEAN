"use server"

import { updateTag } from "next/cache"
import { tenantTag } from "@/lib/tenant-server"
import type { ActionResult } from "@/server/actions/define-action"
import { getContext } from "@/server/context/context"
import { saveBrandingFor } from "./branding"
import { saveInstituteFor } from "./institute"

/** Settings › Branding save. Refreshes the cached institute once it commits. */
export async function saveBranding(
  raw: unknown,
): Promise<ActionResult<{ slug: string }>> {
  const result = await saveBrandingFor(await getContext(), raw)
  if (result.ok) updateTag(tenantTag(result.data.slug))
  return result
}

/** Settings › Institute save. */
export async function saveInstitute(
  raw: unknown,
): Promise<ActionResult<{ slug: string }>> {
  const result = await saveInstituteFor(await getContext(), raw)
  if (result.ok) updateTag(tenantTag(result.data.slug))
  return result
}
