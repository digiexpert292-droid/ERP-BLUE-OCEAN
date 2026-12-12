"use server"

import { updateTag } from "next/cache"
import { tenantTag } from "@/lib/tenant-server"
import type { ActionResult } from "@/server/actions/define-action"
import { getContext } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { saveBrandingFor } from "./branding"
import { createCampusFor, updateCampusFor } from "./campuses"
import { saveInstituteFor } from "./institute"
import type { Campus } from "@/lib/tenancy"

/** Settings › Branding save. Refreshes the cached institute once it commits. */
export async function saveBranding(
  raw: unknown,
): Promise<ActionResult<{ slug: string }>> {
  const result = await saveBrandingFor(await getContext(), raw)
  if (result.ok) updateTag(tenantTag(result.data.slug))
  return result
}

/** Settings › Campuses: owner adds a campus. Refreshes the cached institute. */
export async function createCampus(
  raw: unknown,
): Promise<ActionResult<Campus>> {
  const ctx = await getContext()
  const result = await createCampusFor(ctx, raw)
  if (result.ok) await refreshInstitute(ctx.tenantId)
  return result
}

/** Settings › Campuses: owner renames a campus. */
export async function updateCampus(
  raw: unknown,
): Promise<ActionResult<Campus>> {
  const ctx = await getContext()
  const result = await updateCampusFor(ctx, raw)
  if (result.ok) await refreshInstitute(ctx.tenantId)
  return result
}

async function refreshInstitute(tenantId: string) {
  const { slug } = await prisma.tenant.findUniqueOrThrow({
    where: { id: tenantId },
    select: { slug: true },
  })
  updateTag(tenantTag(slug))
}

/** Settings › Institute save. */
export async function saveInstitute(
  raw: unknown,
): Promise<ActionResult<{ slug: string }>> {
  const result = await saveInstituteFor(await getContext(), raw)
  if (result.ok) updateTag(tenantTag(result.data.slug))
  return result
}
