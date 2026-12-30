import "server-only"
import { adminDelete } from "@/server/actions/admin-delete"
import { deletePerson } from "@/server/people/delete-person"
import { z } from "zod"
import { guardianRelations, phone } from "@/lib/validators/people"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantTx } from "@/server/db/tenant-scope"
import { requirePermission } from "@/server/guards/guards"
import { assertLoginEmailFree, loginPhone } from "@/server/people/logins"

// Parents and guardians: add, link to / unlink from students, and the
// view-only parent login. Turning the login on creates an invited "parent"
// membership for the guardian's email; actions.ts makes its invite link.
// Permission row: "students" (Students & enrolment).

export type GuardianRow = {
  id: string
  name: string
  phone: string
  email: string
  /** Relation to the first linked student, e.g. "Father". */
  relation: string
  portalAccess: boolean
  /** The login is on, but the parent has not set a password yet. */
  invited: boolean
  children: { id: string; name: string; studentNo: string; relation: string }[]
}

export async function listGuardians(ctx: Context): Promise<GuardianRow[]> {
  await requirePermission(ctx, "students", "view")
  const rows = await ctx.db.guardian.findMany({
    orderBy: { name: "asc" },
    include: {
      user: { select: { status: true } },
      students: {
        orderBy: { student: { name: "asc" } },
        include: {
          student: { select: { id: true, name: true, studentNo: true } },
        },
      },
    },
  })
  return rows.map((g) => ({
    id: g.id,
    name: g.name,
    phone: g.phone,
    email: g.email ?? "",
    relation: g.students[0]?.relation ?? "Guardian",
    portalAccess: !!g.user && g.user.status !== "DEACTIVATED",
    invited: g.user?.status === "INVITED",
    children: g.students.map((l) => ({ ...l.student, relation: l.relation })),
  }))
}

/** For the link dialogs: every student, and every guardian. */
export async function linkChoices(ctx: Context) {
  await requirePermission(ctx, "students", "view")
  const [students, guardians] = await Promise.all([
    ctx.db.student.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, studentNo: true },
    }),
    ctx.db.guardian.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, phone: true },
    }),
  ])
  return { students, guardians }
}

const relation = z.enum(guardianRelations, "Select the relation")

export const guardianSchema = z.object({
  name: z.string().trim().min(3, "Enter the name").max(120),
  phone,
  email: z.union([z.literal(""), z.email("Enter a valid email").max(191)]),
  /** Optional first student to link. */
  studentId: z.string(),
  relation,
})

export const guardianUpdateSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(3, "Enter the name").max(120),
  phone,
  email: z.union([z.literal(""), z.email("Enter a valid email").max(191)]),
})

export const linkSchema = z.object({
  guardianId: z.string().min(1, "Choose a guardian."),
  studentId: z.string().min(1, "Choose a student."),
  relation,
})

export const unlinkSchema = z.object({
  guardianId: z.string().min(1),
  studentId: z.string().min(1),
})

export const portalSchema = z.object({
  guardianId: z.string().min(1),
  on: z.boolean(),
})

const write = {
  module: "core" as const,
  permission: { module: "students" as const, level: "full" as const },
}

const fieldError = (field: string, message: string) =>
  new ActionError(message, { [field]: [message] })

/** Links a guardian to a student; the student's first guardian is the primary one. */
export async function linkStudent(
  tx: TenantTx,
  tenantId: string,
  input: { guardianId: string; studentId: string; relation: string },
) {
  const [student, existing, primary] = await Promise.all([
    tx.student.findFirst({
      where: { id: input.studentId },
      select: { id: true, name: true },
    }),
    tx.studentGuardian.findFirst({
      where: { guardianId: input.guardianId, studentId: input.studentId },
      select: { studentId: true },
    }),
    tx.studentGuardian.findFirst({
      where: { studentId: input.studentId, isPrimary: true },
      select: { studentId: true },
    }),
  ])
  if (!student) throw fieldError("studentId", "Choose a student.")
  if (existing) throw fieldError("studentId", "This student is already linked.")

  // A guardian who already has a parent login sees the new child too.
  const guardian = await tx.guardian.findFirstOrThrow({
    where: { id: input.guardianId },
    select: { user: { select: { status: true } } },
  })
  await tx.studentGuardian.create({
    data: {
      tenantId,
      studentId: input.studentId,
      guardianId: input.guardianId,
      relation: input.relation,
      isPrimary: !primary,
      portalAccess: !!guardian.user && guardian.user.status !== "DEACTIVATED",
    },
  })
  return student
}

/** A parent login that is waiting for its invite link. */
export type ParentLogin = { userId: string; name: string }

/**
 * Turns a guardian's view-only parent login on or off. On the first time it
 * creates an invited "parent" membership for the guardian's email. Returns the
 * login that still needs an invite link, or null when none does.
 */
export async function setParentLogin(
  tx: TenantTx,
  tenantId: string,
  guardianId: string,
  on: boolean,
): Promise<ParentLogin | null> {
  let invited: string | null = null
  const guardian = await tx.guardian.findFirst({
    where: { id: guardianId },
    select: { id: true, name: true, email: true, phone: true, userId: true },
  })
  if (!guardian) throw new ActionError("This parent no longer exists.")

  if (!on) {
    if (guardian.userId)
      await tx.user.updateMany({
        where: { id: guardian.userId },
        data: { status: "DEACTIVATED" },
      })
  } else if (guardian.userId) {
    // Back on: an accepted login is active again, an unaccepted one stays invited.
    const user = await tx.user.findFirstOrThrow({
      where: { id: guardian.userId },
      select: { authUserId: true },
    })
    await tx.user.updateMany({
      where: { id: guardian.userId },
      data: { status: user.authUserId ? "ACTIVE" : "INVITED" },
    })
    if (!user.authUserId) invited = guardian.userId
  } else {
    if (!guardian.email)
      throw new ActionError(
        "Add the parent's email first; the login invite goes there.",
      )
    const taken = await tx.user.findFirst({
      where: { email: { equals: guardian.email, mode: "insensitive" } },
      select: { id: true },
    })
    if (taken)
      throw new ActionError(
        "This email already has a login here. Use another email for the parent.",
      )
    const role = await tx.role.findFirstOrThrow({
      where: { key: "parent" },
      select: { id: true },
    })
    const user = await tx.user.create({
      data: {
        tenantId: tenantId,
        name: guardian.name,
        email: guardian.email,
        phone: await loginPhone(tx, guardian.phone),
        status: "INVITED",
        roleId: role.id,
      },
      select: { id: true },
    })
    await tx.guardian.update({
      where: { id: guardian.id },
      data: { userId: user.id },
    })
    invited = user.id
  }

  await tx.studentGuardian.updateMany({
    where: { guardianId: guardian.id },
    data: { portalAccess: on },
  })
  return invited ? { userId: invited, name: guardian.name } : null
}

export function createGuardianFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: guardianSchema,
      audit: (input, g) => ({
        action: "create",
        module: "students",
        recordType: "guardian",
        recordId: g.id,
        summary: `Parent added: ${input.name}`,
      }),
    },
    async ({ tx }, input) => {
      const samePhone = await tx.guardian.findFirst({
        where: { phone: input.phone },
        select: { id: true },
      })
      if (samePhone)
        throw fieldError("phone", "A parent with this phone already exists.")
      const guardian = await tx.guardian.create({
        data: {
          tenantId: ctx.tenantId,
          name: input.name,
          phone: input.phone,
          email: input.email.toLowerCase() || null,
        },
        select: { id: true },
      })
      if (input.studentId)
        await linkStudent(tx, ctx.tenantId, {
          ...input,
          guardianId: guardian.id,
        })
      return guardian
    },
    raw,
  )
}

/**
 * Edits a parent's name, phone and email. Their links to children stay. A
 * parent with a login keeps it in step; once they have signed in, the
 * sign-in email can't be changed here.
 */
export function updateGuardianFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: guardianUpdateSchema,
      audit: (input) => ({
        action: "update",
        module: "students",
        recordType: "guardian",
        recordId: input.id,
        summary: `Parent updated: ${input.name}`,
        changes: input,
      }),
    },
    async ({ tx }, input) => {
      const guardian = await tx.guardian.findFirst({
        where: { id: input.id },
        select: {
          id: true,
          userId: true,
          user: { select: { email: true, authUserId: true } },
        },
      })
      if (!guardian) throw new ActionError("This parent no longer exists.")
      const email = input.email.toLowerCase()
      const samePhone = await tx.guardian.findFirst({
        where: { phone: input.phone, id: { not: input.id } },
        select: { id: true },
      })
      if (samePhone)
        throw fieldError("phone", "A parent with this phone already exists.")

      const user = guardian.user
      if (guardian.userId && user) {
        if (!email)
          throw fieldError("email", "This parent has a login; keep an email.")
        const emailChanged = email !== user.email.toLowerCase()
        if (emailChanged && user.authUserId)
          throw fieldError(
            "email",
            "This parent already signs in with this email; it can't be changed here.",
          )
        if (emailChanged) await assertLoginEmailFree(tx, email, guardian.userId)
        const phoneTaken = await tx.user.findFirst({
          where: { phone: input.phone, id: { not: guardian.userId } },
          select: { id: true },
        })
        await tx.user.update({
          where: { id: guardian.userId },
          data: {
            name: input.name,
            email,
            ...(!phoneTaken && { phone: input.phone }),
          },
        })
      }
      return tx.guardian.update({
        where: { id: guardian.id },
        data: { name: input.name, phone: input.phone, email: email || null },
        select: { id: true },
      })
    },
    raw,
  )
}

export function linkGuardianFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ guardianId: string; studentId: string }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: linkSchema,
      audit: (input) => ({
        action: "update",
        module: "students",
        recordType: "student",
        recordId: input.studentId,
        summary: "Guardian linked to a student",
        changes: input,
      }),
    },
    async ({ tx }, input) => {
      const guardian = await tx.guardian.findFirst({
        where: { id: input.guardianId },
        select: { id: true },
      })
      if (!guardian) throw fieldError("guardianId", "Choose a guardian.")
      await linkStudent(tx, ctx.tenantId, input)
      return { guardianId: input.guardianId, studentId: input.studentId }
    },
    raw,
  )
}

export function unlinkGuardianFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ guardianId: string; studentId: string }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: unlinkSchema,
      audit: (input) => ({
        action: "update",
        module: "students",
        recordType: "student",
        recordId: input.studentId,
        summary: "Guardian unlinked from a student",
        changes: input,
      }),
    },
    async ({ tx }, input) => {
      const { count } = await tx.studentGuardian.deleteMany({
        where: { guardianId: input.guardianId, studentId: input.studentId },
      })
      if (!count)
        throw new ActionError("This guardian is not linked to the student.")
      // Keep one primary guardian when the primary one is removed.
      const [primary, next] = await Promise.all([
        tx.studentGuardian.findFirst({
          where: { studentId: input.studentId, isPrimary: true },
          select: { guardianId: true },
        }),
        tx.studentGuardian.findFirst({
          where: { studentId: input.studentId },
          select: { guardianId: true },
        }),
      ])
      if (!primary && next)
        await tx.studentGuardian.updateMany({
          where: { studentId: input.studentId, guardianId: next.guardianId },
          data: { isPrimary: true },
        })
      return input
    },
    raw,
  )
}

export function setParentPortalFor(
  ctx: Context,
  raw: unknown,
): Promise<
  ActionResult<{
    guardianId: string
    on: boolean
    toInvite: ParentLogin | null
  }>
> {
  return runAction(
    ctx,
    {
      module: "parent-portal",
      permission: write.permission,
      input: portalSchema,
      audit: (input) => ({
        action: "update",
        module: "students",
        recordType: "guardian",
        recordId: input.guardianId,
        summary: input.on
          ? "Parent login turned on"
          : "Parent login turned off",
      }),
    },
    async ({ tx }, input) => {
      const toInvite = await setParentLogin(
        tx,
        ctx.tenantId,
        input.guardianId,
        input.on,
      )
      return { ...input, toInvite }
    },
    raw,
  )
}

/** Deletes a parent added by mistake; anyone with history is refused. */
export const deleteGuardianFor = adminDelete(
  {
    module: "core",
    permission: "students",
    recordType: "guardian",
    what: "Parent",
  },
  async (ctx, id) => {
    const found = await ctx.tx.guardian.findFirst({
      where: { id },
      select: { id: true, name: true, userId: true },
    })
    if (!found) throw new ActionError("This parent no longer exists.")
    await deletePerson(ctx, found, {
      instead: "Unlink their students first, or turn off their parent login.",
      remove: () => ctx.tx.guardian.delete({ where: { id } }),
    })
    return found.name
  },
)
