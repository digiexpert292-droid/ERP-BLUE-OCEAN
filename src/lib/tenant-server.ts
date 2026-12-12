import "server-only"
import { cacheTag } from "next/cache"
import { notFound } from "next/navigation"
import { DEFAULT_TENANT, type Tenant } from "@/lib/tenancy"
import { loadTenant } from "@/server/tenants/queries"

// Server-side institute lookup from the `[tenant]` route segment. Cached per
// institute; a save that changes the institute calls updateTag(tenantTag(slug)).

export const tenantTag = (slug: string) => `tenant:${slug}`

async function cachedTenant(slug: string): Promise<Tenant | null> {
  "use cache"
  cacheTag(tenantTag(slug))
  return loadTenant(slug)
}

export async function getTenantBySlug(slug: string): Promise<Tenant> {
  const tenant = await cachedTenant(slug)
  if (!tenant) notFound()
  return tenant
}

/**
 * The one institute this system runs for. Use it where the URL must not be
 * read (page titles in `generateMetadata`), so metadata can be prerendered.
 */
export function getInstitute(): Promise<Tenant> {
  return getTenantBySlug(DEFAULT_TENANT)
}

export async function getTenant(
  params: Promise<{ tenant: string }>,
): Promise<Tenant> {
  return getTenantBySlug((await params).tenant)
}
