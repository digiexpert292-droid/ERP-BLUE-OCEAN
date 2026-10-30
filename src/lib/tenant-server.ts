import { notFound } from "next/navigation"
import { tenantBySlug } from "@/lib/mock/tenants"
import type { Tenant } from "@/lib/tenancy"

// Server-side institute lookup from the `[tenant]` route segment.

export function getTenantBySlug(slug: string): Tenant {
  const tenant = tenantBySlug(slug)
  if (!tenant) notFound()
  return tenant
}

export async function getTenant(
  params: Promise<{ tenant: string }>,
): Promise<Tenant> {
  return getTenantBySlug((await params).tenant)
}
