import { prisma } from "@/server/db/prisma"

// Small builders for database tests. Each creates the least data a test needs.

const TEST_PLAN = "starter"

/** An institute on the Starter plan; its id and slug are both `slug`. */
export async function makeTenant(slug: string): Promise<{ id: string }> {
  await prisma.plan.upsert({
    where: { id: TEST_PLAN },
    update: {},
    create: { id: TEST_PLAN, name: "Starter", pricePerStudent: 0, minimum: 0 },
  })
  return prisma.tenant.create({
    data: {
      id: slug,
      slug,
      type: "ACADEMY",
      planId: TEST_PLAN,
      branding: {},
      settings: {},
      limits: {},
    },
    select: { id: true },
  })
}

/**
 * An active Blue Ocean member with the given role (needs the seed's roles).
 * Returns the account id, ready for `buildContext`.
 */
export async function makeMember(roleKey: string): Promise<string> {
  const account = await makeAccount(`${roleKey}@test.local`)
  const role = await prisma.role.findFirstOrThrow({ where: { key: roleKey } })
  await prisma.user.create({
    data: {
      tenantId: role.tenantId,
      authUserId: account.id,
      name: "Test Member",
      email: account.email,
      status: "ACTIVE",
      roleId: role.id,
    },
  })
  return account.id
}

/** A sign-in account (Better Auth user) with a predictable id. */
export function makeAccount(email: string) {
  return prisma.authUser.create({
    data: { id: `acc-${email}`, name: "Ayesha Khan", email },
  })
}
