import "server-only"
import { z } from "zod"
import { moduleDefs, type ModuleId, type PlanId } from "@/lib/modules"
import { toggleModule } from "@/lib/platform-rules"
import type {
  InstituteType,
  TenantBranding,
  TenantSettings,
  TenantStatus,
} from "@/lib/tenancy"
import { campusToday } from "@/lib/time"
import { getSignedIn, type SignedIn } from "@/server/auth/viewer"
import type { StudentStatus } from "@/generated/prisma/client"
import { prisma } from "@/server/db/prisma"

// The product owner's console: every institute, its plan, modules and usage,
// read from the database. Tenants are shared tables, so this uses the plain
// client and checks the platform role itself. Only the platform owner may
// change an institute; support and billing staff may look.

export class PlatformError extends Error {}

type PlatformViewer = Extract<SignedIn, { kind: "platform" }>

export async function requirePlatform(write = false): Promise<PlatformViewer> {
  const viewer = await getSignedIn()
  if (viewer?.kind !== "platform")
    throw new PlatformError("Only the platform team can do this.")
  if (write && viewer.role !== "platform_owner")
    throw new PlatformError("Only the platform owner can change institutes.")
  return viewer
}

/** Students still studying (not completed, not withdrawn). */
const studying = {
  status: { in: ["ENROLLED", "ACTIVE", "ON_HOLD"] as StudentStatus[] },
}

export type InstituteLimits = {
  students: number
  staff: number
  storageGb: number
  aiCredits: number
}

export type InstituteSummary = {
  id: string
  slug: string
  name: string
  type: InstituteType
  status: TenantStatus
  planId: PlanId
  planName: string
  students: number
  /** Active logins of staff and trainers (not students or parents). */
  staff: number
  logins: number
  campuses: number
  modules: number
  limits: InstituteLimits
  createdOn: string
  /** Last sign-in by anyone at the institute (ISO), if any. */
  lastActive: string | null
}

const iso = (d: Date) => d.toISOString().slice(0, 10)
const lower = <T extends string>(s: string) => s.toLowerCase() as T

async function summaries(where: { slug?: string } = {}) {
  const rows = await prisma.tenant.findMany({
    where,
    orderBy: { createdAt: "asc" },
    include: {
      plan: { select: { name: true } },
      _count: {
        select: { campuses: true, modules: { where: { enabled: true } } },
      },
    },
  })
  const ids = rows.map((r) => r.id)
  const [students, logins, staff, lastSeen] = await Promise.all([
    prisma.student.groupBy({
      by: ["tenantId"],
      where: { tenantId: { in: ids }, ...studying },
      _count: true,
    }),
    prisma.user.groupBy({
      by: ["tenantId"],
      where: { tenantId: { in: ids }, status: "ACTIVE" },
      _count: true,
    }),
    prisma.user.groupBy({
      by: ["tenantId"],
      where: {
        tenantId: { in: ids },
        status: "ACTIVE",
        role: { key: { notIn: ["student", "parent"] } },
      },
      _count: true,
    }),
    prisma.user.groupBy({
      by: ["tenantId"],
      where: { tenantId: { in: ids } },
      _max: { lastLoginAt: true },
    }),
  ])
  const count = (list: { tenantId: string; _count: number }[], id: string) =>
    list.find((x) => x.tenantId === id)?._count ?? 0

  return rows.map((t): InstituteSummary => {
    const last = lastSeen.find((x) => x.tenantId === t.id)?._max.lastLoginAt
    return {
      id: t.id,
      slug: t.slug,
      name: (t.branding as TenantBranding).displayName,
      type: lower<InstituteType>(t.type),
      status: lower<TenantStatus>(t.status),
      planId: t.planId as PlanId,
      planName: t.plan.name,
      students: count(students, t.id),
      staff: count(staff, t.id),
      logins: count(logins, t.id),
      campuses: t._count.campuses,
      modules: t._count.modules,
      limits: t.limits as InstituteLimits,
      createdOn: iso(t.createdAt),
      lastActive: last ? last.toISOString() : null,
    }
  })
}

export async function listInstitutes(): Promise<InstituteSummary[]> {
  await requirePlatform()
  return summaries()
}

export type PlanView = {
  id: PlanId
  name: string
  pricePerStudent: number
  minimum: number
  active: boolean
  modules: ModuleId[]
  institutes: number
}

export async function listPlans(): Promise<PlanView[]> {
  await requirePlatform()
  const rows = await prisma.plan.findMany({
    orderBy: { pricePerStudent: "asc" },
    include: {
      modules: { select: { moduleId: true } },
      _count: { select: { tenants: true } },
    },
  })
  return rows.map((p) => ({
    id: p.id as PlanId,
    name: p.name,
    pricePerStudent: Number(p.pricePerStudent),
    minimum: Number(p.minimum),
    active: p.active,
    modules: p.modules.map((m) => m.moduleId as ModuleId),
    institutes: p._count.tenants,
  }))
}

const monthStart = () => new Date(`${campusToday().slice(0, 7)}-01T00:00:00Z`)

/** AI credits each institute used this month. */
async function aiUsedThisMonth(): Promise<Map<string, number>> {
  const rows = await prisma.aiUsage.findMany({
    where: { month: monthStart() },
    select: { tenantId: true, used: true },
  })
  return new Map(rows.map((r) => [r.tenantId, r.used]))
}

export type AiUsageRow = InstituteSummary & { aiUsed: number; aiOn: boolean }

export async function listAiUsage(): Promise<AiUsageRow[]> {
  await requirePlatform()
  const [rows, used, on] = await Promise.all([
    summaries(),
    aiUsedThisMonth(),
    prisma.tenantModule.findMany({
      where: { moduleId: "ai", enabled: true },
      select: { tenantId: true },
    }),
  ])
  const aiOn = new Set(on.map((m) => m.tenantId))
  return rows.map((r) => ({
    ...r,
    aiUsed: used.get(r.id) ?? 0,
    aiOn: aiOn.has(r.id),
  }))
}

export type InstituteDetail = InstituteSummary & {
  branding: TenantBranding
  settings: TenantSettings
  campusList: { id: string; name: string; code: string; city: string }[]
  enabledModules: ModuleId[]
  aiUsed: number
  /** Changes the platform team made, newest first. */
  history: { id: string; date: string; summary: string }[]
}

export async function getInstituteDetail(
  slug: string,
): Promise<InstituteDetail | null> {
  await requirePlatform()
  const [summary] = await summaries({ slug })
  if (!summary) return null
  const [tenant, used, history] = await Promise.all([
    prisma.tenant.findUniqueOrThrow({
      where: { id: summary.id },
      include: {
        campuses: { orderBy: { name: "asc" } },
        modules: { where: { enabled: true }, select: { moduleId: true } },
      },
    }),
    aiUsedThisMonth(),
    prisma.auditLog.findMany({
      where: { tenantId: summary.id, module: "platform" },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: { id: true, createdAt: true, summary: true },
    }),
  ])
  return {
    ...summary,
    branding: tenant.branding as TenantBranding,
    settings: tenant.settings as TenantSettings,
    campusList: tenant.campuses.map((c) => ({
      id: c.id,
      name: c.name,
      code: c.code,
      city: c.city,
    })),
    enabledModules: tenant.modules.map((m) => m.moduleId as ModuleId),
    aiUsed: used.get(summary.id) ?? 0,
    history: history.map((h) => ({
      id: h.id,
      date: h.createdAt.toISOString(),
      summary: h.summary,
    })),
  }
}

/** How many institutes have each module switched on. */
export async function moduleUse(): Promise<Map<string, number>> {
  await requirePlatform()
  const rows = await prisma.tenantModule.groupBy({
    by: ["moduleId"],
    where: { enabled: true },
    _count: true,
  })
  return new Map(rows.map((r) => [r.moduleId, r._count]))
}

export type TeamMember = {
  id: string
  name: string
  email: string
  role: "Owner" | "Support" | "Billing"
  active: boolean
  twoFactor: boolean
  /** Last sign-in (ISO), if any. */
  lastActive: string | null
}

const teamRole = {
  PLATFORM_OWNER: "Owner",
  PLATFORM_SUPPORT: "Support",
  PLATFORM_BILLING: "Billing",
} as const

export async function listTeam(): Promise<TeamMember[]> {
  await requirePlatform()
  const rows = await prisma.platformStaff.findMany({
    orderBy: { createdAt: "asc" },
    include: {
      account: {
        select: {
          name: true,
          email: true,
          twoFactorEnabled: true,
          sessions: {
            orderBy: { createdAt: "desc" },
            take: 1,
            select: { createdAt: true },
          },
        },
      },
    },
  })
  return rows.map((r) => ({
    id: r.id,
    name: r.account.name,
    email: r.account.email,
    role: teamRole[r.role],
    active: r.active,
    twoFactor: Boolean(r.account.twoFactorEnabled),
    lastActive: r.account.sessions[0]?.createdAt.toISOString() ?? null,
  }))
}

// ---- Changes (platform owner only) ----

export type PlatformResult = { ok: true } | { ok: false; error: string }

const moduleIds = moduleDefs.map((m) => m.id) as [ModuleId, ...ModuleId[]]

export const modulesSchema = z.object({
  slug: z.string().min(1).max(40),
  modules: z.array(z.enum(moduleIds)),
})
export const statusSchema = z.object({
  slug: z.string().min(1).max(40),
  status: z.enum(["active", "suspended"]),
})
export const planSchema = z.object({
  slug: z.string().min(1).max(40),
  planId: z.string().min(1).max(20),
})

async function change(
  raw: unknown,
  schema: z.ZodType,
  apply: (
    viewer: PlatformViewer,
    tenant: { id: string; slug: string; planId: string; status: string },
    input: never,
  ) => Promise<string>,
): Promise<PlatformResult> {
  const parsed = schema.safeParse(raw)
  if (!parsed.success) return { ok: false, error: "Check the details." }
  try {
    const viewer = await requirePlatform(true)
    const input = parsed.data as { slug: string }
    const tenant = await prisma.tenant.findUnique({
      where: { slug: input.slug },
      select: { id: true, slug: true, planId: true, status: true },
    })
    if (!tenant) return { ok: false, error: "This institute no longer exists." }
    const summary = await apply(viewer, tenant, parsed.data as never)
    // The institute sees platform changes in its own audit log.
    await prisma.auditLog.create({
      data: {
        tenantId: tenant.id,
        action: "update",
        module: "platform",
        recordType: "tenant",
        recordId: tenant.id,
        summary: `${summary} (by ${viewer.name}, platform)`.slice(0, 255),
        changes: parsed.data as object,
      },
    })
    return { ok: true }
  } catch (error) {
    if (error instanceof PlatformError)
      return { ok: false, error: error.message }
    throw error
  }
}

/**
 * Saves an institute's modules. Dependencies are completed (a module brings
 * what it needs) and Core always stays on. Modules outside the plan are
 * marked as add-ons, the rest as plan modules.
 */
export function saveInstituteModulesFor(raw: unknown) {
  return change(raw, modulesSchema, async (_viewer, tenant, input) => {
    const { modules } = input as z.infer<typeof modulesSchema>
    const wanted = modules.reduce<ModuleId[]>(
      (on, id) => toggleModule(on, id, true),
      ["core"],
    )
    const inPlan = new Set(
      (
        await prisma.planModule.findMany({
          where: { planId: tenant.planId },
          select: { moduleId: true },
        })
      ).map((m) => m.moduleId),
    )
    await prisma.$transaction([
      prisma.tenantModule.updateMany({
        where: { tenantId: tenant.id, moduleId: { notIn: wanted } },
        data: { enabled: false },
      }),
      ...wanted.map((moduleId) =>
        prisma.tenantModule.upsert({
          where: { tenantId_moduleId: { tenantId: tenant.id, moduleId } },
          update: {
            enabled: true,
            source: inPlan.has(moduleId) ? "PLAN" : "ADDON",
          },
          create: {
            tenantId: tenant.id,
            moduleId,
            enabled: true,
            source: inPlan.has(moduleId) ? "PLAN" : "ADDON",
          },
        }),
      ),
    ])
    return `Modules changed: ${wanted.length} on`
  })
}

/** Suspends an institute (nobody there can sign in) or makes it active again. */
export function setInstituteStatusFor(raw: unknown) {
  return change(raw, statusSchema, async (_viewer, tenant, input) => {
    const { status } = input as z.infer<typeof statusSchema>
    await prisma.tenant.update({
      where: { id: tenant.id },
      data: { status: status === "suspended" ? "SUSPENDED" : "ACTIVE" },
    })
    return status === "suspended"
      ? "Institute suspended"
      : "Institute reactivated"
  })
}

/** Moves an institute to another plan; its modules are left as they are. */
export function changeInstitutePlanFor(raw: unknown) {
  return change(raw, planSchema, async (_viewer, tenant, input) => {
    const { planId } = input as z.infer<typeof planSchema>
    const plan = await prisma.plan.findFirst({
      where: { id: planId, active: true },
      select: { id: true, name: true },
    })
    if (!plan) throw new PlatformError("Choose an active plan.")
    await prisma.tenant.update({
      where: { id: tenant.id },
      data: { planId: plan.id },
    })
    return `Plan changed to ${plan.name}`
  })
}
