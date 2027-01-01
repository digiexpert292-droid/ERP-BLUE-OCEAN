import "server-only"
import { roles } from "@/lib/rbac"
import { ActionError } from "@/server/actions/define-action"
import type { TenantTx } from "@/server/db/tenant-scope"

// Logins (memberships in `users`) for people the institute adds: trainers,
// staff and parents. A login's email and phone are unique in the institute.
// Staff without a login (a guard, a peon) still get a NO_LOGIN membership:
// HR and payroll key on it, but it is never invited and never signs in.

/** True for a membership that can sign in (or be invited to), not a record-only one. */
export function hasLogin<T extends { status: string }>(
  user: T,
): user is T & { status: "ACTIVE" | "INVITED" | "DEACTIVATED" } {
  return user.status !== "NO_LOGIN"
}

/** The role a NO_LOGIN membership carries: the least-privileged staff role. */
export const NO_LOGIN_ROLE = "front_desk"

const fieldError = (field: string, message: string) =>
  new ActionError(message, { [field]: [message] })

/** Refuses an email or phone that another login already uses. */
export async function assertLoginFree(
  tx: TenantTx,
  email: string,
  phone: string,
  exceptUserId?: string | null,
) {
  const others = exceptUserId ? { id: { not: exceptUserId } } : {}
  const [sameEmail, samePhone] = await Promise.all([
    tx.user.findFirst({
      where: { ...others, email: { equals: email, mode: "insensitive" } },
      select: { id: true },
    }),
    tx.user.findFirst({ where: { ...others, phone }, select: { id: true } }),
  ])
  if (sameEmail)
    throw fieldError("email", "Someone here already uses this email.")
  if (samePhone)
    throw fieldError("phone", "Someone here already uses this phone.")
}

/** Refuses an email that another login already uses (student logins: phones may be shared with a parent). */
export async function assertLoginEmailFree(
  tx: TenantTx,
  email: string,
  exceptUserId?: string | null,
) {
  const clash = await tx.user.findFirst({
    where: {
      ...(exceptUserId ? { id: { not: exceptUserId } } : {}),
      email: { equals: email, mode: "insensitive" },
    },
    select: { status: true, role: { select: { key: true, label: true } } },
  })
  if (!clash) return
  const owner = hasLogin(clash)
    ? `${roles.find((r) => r.key === clash.role.key)?.label ?? clash.role.label} login`
    : "staff member"
  throw fieldError(
    "email",
    `This email is already used here (${owner}). Use another email.`,
  )
}

/**
 * The phone to keep on a student or parent login. Families share phones and a
 * login's phone is unique, so the first login keeps it and the next goes
 * without; sign-in is by email.
 */
export async function loginPhone(
  tx: TenantTx,
  phone: string,
  exceptUserId?: string,
): Promise<string | null> {
  const taken = await tx.user.findFirst({
    where: { phone, ...(exceptUserId && { id: { not: exceptUserId } }) },
    select: { id: true },
  })
  return taken ? null : phone
}

/** A membership for HR and payroll only: no invite, no sign-in, no portal. */
export async function recordOnlyMember(
  tx: TenantTx,
  tenantId: string,
  person: { name: string; email: string; phone: string },
): Promise<{ id: string }> {
  await assertLoginFree(tx, person.email, person.phone)
  const role = await tx.role.findFirstOrThrow({
    where: { key: NO_LOGIN_ROLE },
    select: { id: true },
  })
  return tx.user.create({
    data: {
      tenantId,
      name: person.name,
      email: person.email,
      phone: person.phone,
      status: "NO_LOGIN",
      roleId: role.id,
    },
    select: { id: true },
  })
}

/** Creates an invited login with a role; the person sets a password from the invite. */
export async function inviteLogin(
  tx: TenantTx,
  tenantId: string,
  person: { name: string; email: string; phone: string; roleKey: string },
): Promise<{ id: string }> {
  await assertLoginFree(tx, person.email, person.phone)
  const role = await tx.role.findFirstOrThrow({
    where: { key: person.roleKey },
    select: { id: true },
  })
  return tx.user.create({
    data: {
      tenantId,
      name: person.name,
      email: person.email,
      phone: person.phone,
      status: "INVITED",
      roleId: role.id,
    },
    select: { id: true },
  })
}

/**
 * Keeps a login in step with the person's record: same name, email and phone;
 * off while the person is inactive, otherwise active (or still invited).
 */
export async function syncLogin(
  tx: TenantTx,
  userId: string,
  person: {
    name: string
    email: string
    phone: string | null
    inactive: boolean
  },
) {
  const user = await tx.user.findFirstOrThrow({
    where: { id: userId },
    select: { authUserId: true, status: true },
  })
  await tx.user.update({
    where: { id: userId },
    data: {
      name: person.name,
      email: person.email,
      phone: person.phone,
      // A NO_LOGIN membership stays one: leaving it must never make it invitable.
      status:
        user.status === "NO_LOGIN"
          ? "NO_LOGIN"
          : person.inactive
            ? "DEACTIVATED"
            : user.authUserId
              ? "ACTIVE"
              : "INVITED",
    },
  })
}
