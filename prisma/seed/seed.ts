import { hashPassword } from "better-auth/crypto"
import type { PrismaClient } from "@/generated/prisma/client"
import { plans } from "@/lib/modules"
import { defaultMatrix, modules, roles } from "@/lib/rbac"
import { tenants } from "@/lib/institutes"

// Starting data for Blue Ocean: plans, the institute with its campuses,
// modules and roles, and the two accounts that can sign in first (the
// institute's super admin and the platform owner). Everyone else is added
// from the app. Safe to run again: every write is an upsert on a natural key.

// Sign-in emails come from .env (SEED_ADMIN_EMAIL, SEED_OWNER_EMAIL), with
// these defaults; the shared password is SEED_ADMIN_PASSWORD.
export const SEED_ACCOUNTS = {
  superAdmin: {
    id: "acc-blue-ocean-admin",
    name: "Blue Ocean Admin",
    email: process.env.SEED_ADMIN_EMAIL || "admin@studyblueocean.com",
  },
  platformOwner: {
    id: "acc-platform-owner",
    name: "Sohaib Akram",
    email: process.env.SEED_OWNER_EMAIL || "owner@campus.studyblueocean.com",
  },
} as const

const blueOcean = tenants[0]!

export async function seed(db: PrismaClient, password: string) {
  await seedPlans(db)
  await seedInstitute(db)
  await seedRoles(db)
  await seedAccounts(db, password)
}

async function seedPlans(db: PrismaClient) {
  for (const p of plans) {
    await db.plan.upsert({
      where: { id: p.id },
      update: { name: p.name, pricePerStudent: p.pricePerStudent, minimum: p.minimum },
      create: { id: p.id, name: p.name, pricePerStudent: p.pricePerStudent, minimum: p.minimum },
    })
    await db.planModule.createMany({
      data: p.modules.map((moduleId) => ({ planId: p.id, moduleId })),
      skipDuplicates: true,
    })
  }
}

async function seedInstitute(db: PrismaClient) {
  const t = blueOcean
  const data = {
    slug: t.slug,
    type: "ACADEMY",
    status: "ACTIVE",
    planId: t.planId,
    branding: t.branding,
    settings: t.settings,
    limits: t.limits,
  } as const
  await db.tenant.upsert({
    where: { id: t.id },
    update: data,
    create: { id: t.id, ...data },
  })
  for (const c of t.campuses) {
    const campus = {
      name: c.name,
      code: c.code,
      city: c.city,
      currency: c.currency ?? null,
      timeZone: c.timeZone ?? null,
    }
    await db.campus.upsert({
      where: { id: c.id },
      update: campus,
      create: { id: c.id, tenantId: t.id, ...campus },
    })
  }
  await db.tenantModule.createMany({
    data: t.modules.map((moduleId) => ({ tenantId: t.id, moduleId })),
    skipDuplicates: true,
  })
}

async function seedRoles(db: PrismaClient) {
  const permissionIds = new Map<string, string>()
  for (const m of modules) {
    const row = await db.permission.upsert({
      where: { key: m.key },
      update: { label: m.label },
      create: { key: m.key, label: m.label },
    })
    permissionIds.set(m.key, row.id)
  }

  const matrix = defaultMatrix()
  const tenantId = blueOcean.id
  for (const r of roles) {
    const role = await db.role.upsert({
      where: { tenantId_key: { tenantId, key: r.key } },
      update: { label: r.label, description: r.description },
      create: { tenantId, key: r.key, label: r.label, description: r.description },
    })
    await db.rolePermission.createMany({
      data: modules.map((m) => ({
        roleId: role.id,
        tenantId,
        permissionId: permissionIds.get(m.key)!,
        level: matrix[r.key][m.key].toUpperCase() as "FULL" | "VIEW" | "OWN" | "NONE",
      })),
      skipDuplicates: true,
    })
  }
}

/** A sign-in account with an email + password login. */
async function upsertAccount(
  db: PrismaClient,
  a: { id: string; name: string; email: string },
  passwordHash: string,
) {
  await db.authUser.upsert({
    where: { id: a.id },
    update: { name: a.name, email: a.email },
    create: { id: a.id, name: a.name, email: a.email, emailVerified: true },
  })
  await db.authAccount.upsert({
    where: { id: `cred-${a.id}` },
    // Re-running the seed resets the password to SEED_ADMIN_PASSWORD.
    update: { password: passwordHash },
    create: {
      id: `cred-${a.id}`,
      userId: a.id,
      accountId: a.id,
      providerId: "credential",
      password: passwordHash,
    },
  })
}

async function seedAccounts(db: PrismaClient, password: string) {
  const passwordHash = await hashPassword(password)
  const { superAdmin, platformOwner } = SEED_ACCOUNTS
  const tenantId = blueOcean.id

  await upsertAccount(db, superAdmin, passwordHash)
  const role = await db.role.findUniqueOrThrow({
    where: { tenantId_key: { tenantId, key: "super_admin" } },
  })
  await db.user.upsert({
    where: { tenantId_email: { tenantId, email: superAdmin.email } },
    update: {},
    create: {
      tenantId,
      authUserId: superAdmin.id,
      name: superAdmin.name,
      email: superAdmin.email,
      status: "ACTIVE",
      roleId: role.id,
    },
  })

  await upsertAccount(db, platformOwner, passwordHash)
  await db.platformStaff.upsert({
    where: { authUserId: platformOwner.id },
    update: {},
    create: { authUserId: platformOwner.id, role: "PLATFORM_OWNER" },
  })
}
