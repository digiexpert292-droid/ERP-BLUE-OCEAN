import "server-only"
import type { Currency } from "@/lib/format"
import type { ModuleId, PlanId } from "@/lib/modules"
import type {
  InstituteType,
  Tenant,
  TenantBranding,
  TenantSettings,
  TenantStatus,
} from "@/lib/tenancy"
import { prisma } from "@/server/db/prisma"

// The institute as the app uses it, read from the database. Tenants are a
// shared table (looked up by slug before any institute is known), so this uses
// the plain client; it only ever returns the one institute asked for.

export async function loadTenant(slug: string): Promise<Tenant | null> {
  const row = await prisma.tenant.findUnique({
    where: { slug },
    include: {
      campuses: { orderBy: { id: "asc" } },
      modules: { where: { enabled: true }, select: { moduleId: true } },
    },
  })
  if (!row) return null

  return {
    id: row.id,
    slug: row.slug,
    type: row.type.toLowerCase() as InstituteType,
    status: row.status.toLowerCase() as TenantStatus,
    planId: row.planId as PlanId,
    modules: row.modules.map((m) => m.moduleId as ModuleId),
    branding: row.branding as TenantBranding,
    settings: row.settings as TenantSettings,
    limits: row.limits as Tenant["limits"],
    campuses: row.campuses.map((c) => ({
      id: c.id,
      tenantId: c.tenantId,
      name: c.name,
      code: c.code,
      city: c.city,
      ...(c.currency ? { currency: c.currency as Currency } : {}),
      ...(c.timeZone ? { timeZone: c.timeZone } : {}),
    })),
  }
}
