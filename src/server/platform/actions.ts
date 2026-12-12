"use server"

import { updateTag } from "next/cache"
import { tenantTag } from "@/lib/tenant-server"
import { forgetModules } from "@/server/tenants/modules-cache"
import {
  changeInstitutePlanFor,
  saveInstituteModulesFor,
  setInstituteStatusFor,
  type PlatformResult,
} from "./platform"

/** After a change the institute's cached details and module locks are read again. */
function refresh(raw: unknown, result: PlatformResult): PlatformResult {
  const slug = (raw as { slug?: unknown } | null)?.slug
  if (result.ok && typeof slug === "string") {
    updateTag(tenantTag(slug))
    forgetModules(slug)
  }
  return result
}

export async function saveInstituteModules(raw: unknown) {
  return refresh(raw, await saveInstituteModulesFor(raw))
}

export async function setInstituteStatus(raw: unknown) {
  return refresh(raw, await setInstituteStatusFor(raw))
}

export async function changeInstitutePlan(raw: unknown) {
  return refresh(raw, await changeInstitutePlanFor(raw))
}
