import "server-only"
import { adminDelete } from "@/server/actions/admin-delete"
import { deletePerson } from "@/server/people/delete-person"
import { format } from "date-fns"
import { z } from "zod"
import { addDays, campusToday } from "@/lib/time"
import { roles } from "@/lib/rbac"
import {
  staffSchema,
  staffUpdateSchema,
  type staffDepartments,
} from "@/lib/validators/people"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import {
  isAdmin,
  requireAccessManager,
  requirePermission,
} from "@/server/guards/guards"
import { leavingDate } from "@/server/people/leaving"
import { officeRole } from "@/server/modules/access/members"
import {
  assertLoginFree,
  inviteLogin,
  recordOnlyMember,
  syncLogin,
} from "@/server/people/logins"

// Staff: office, academic, accounts, front desk and HR members. A staff member
// may get a login with a role; only a super admin or admin gives one, so HR
// cannot hand out access. Permission row: "staff" (Staff & HR).

type Department = (typeof staffDepartments)[number]
export type StaffStatusLabel = "Active" | "On leave" | "Inactive" | "Invited"

const statusLabel = {
  ACTIVE: "Active",
  ON_LEAVE: "On leave",
  INACTIVE: "Inactive",
} as const
const fromStatus = {
  Active: "ACTIVE",
  "On leave": "ON_LEAVE",
  Inactive: "INACTIVE",
} as const

const isoDay = (d: Date) => d.toISOString().slice(0, 10)
const dayLabel = (d: Date) =>
  format(
    new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()),
    "dd MMM yyyy",
  )
/** The built-in label, or the custom role's own name. */
const roleLabel = (role: { key: string; label: string }) =>
  roles.find((r) => r.key === role.key)?.label ?? role.label

/** An invited member who has not set a password yet shows as "Invited". */
function staffStatus(
  status: keyof typeof statusLabel,
  user: { status: string } | null,
): StaffStatusLabel {
  if (status === "ACTIVE" && user?.status === "INVITED") return "Invited"
  return statusLabel[status]
}

export type StaffRow = {
  id: string
  name: string
  designation: string
  department: Department
  email: string
  phone: string
  status: StaffStatusLabel
  joined: string
  salary: number
  /** "" for a permanent contract. */
  contractEnd: string
  /** True when the contract ends within 30 days. */
  endingSoon: boolean
  login: string
  /** The staff member's membership; HR and payroll key on it. */
  userId: string | null
  /** True for a record-only member (no login yet). */
  noLogin: boolean
}

const include = {
  user: {
    select: { status: true, role: { select: { key: true, label: true } } },
  },
}

function toRow(
  s: {
    id: string
    name: string
    designation: string
    department: string
    email: string
    phone: string
    status: keyof typeof statusLabel
    joinedOn: Date
    contractEnd: Date | null
    salary: unknown
    userId: string | null
    user: { status: string; role: { key: string; label: string } } | null
  },
  today: string,
): StaffRow {
  const end = s.contractEnd ? isoDay(s.contractEnd) : ""
  return {
    id: s.id,
    name: s.name,
    designation: s.designation,
    department: s.department as Department,
    email: s.email,
    phone: s.phone,
    status: staffStatus(s.status, s.user),
    joined: dayLabel(s.joinedOn),
    salary: Number(s.salary),
    contractEnd: s.contractEnd ? dayLabel(s.contractEnd) : "",
    endingSoon: !!end && end >= today && end <= addDays(today, 30),
    login:
      !s.user || s.user.status === "NO_LOGIN"
        ? "No login"
        : s.user.status === "DEACTIVATED"
          ? "Login off"
          : roleLabel(s.user.role),
    userId: s.userId,
    noLogin: s.user?.status === "NO_LOGIN",
  }
}

export async function listStaff(ctx: Context): Promise<StaffRow[]> {
  await requirePermission(ctx, "staff", "view")
  const rows = await ctx.db.staffMember.findMany({
    orderBy: { name: "asc" },
    include,
  })
  const today = campusToday()
  return rows.map((s) => toRow(s, today))
}

export type StaffProfile = StaffRow & {
  /** ISO dates and plain values for the edit form. */
  form: {
    joined: string
    contractEnd: string
    salary: string
    employment: "Active" | "On leave" | "Inactive"
    leftOn: string
  }
}

export async function getStaffMember(
  ctx: Context,
  id: string,
): Promise<StaffProfile | null> {
  await requirePermission(ctx, "staff", "view")
  const s = await ctx.db.staffMember.findFirst({ where: { id }, include })
  if (!s) return null
  return {
    ...toRow(s, campusToday()),
    form: {
      joined: isoDay(s.joinedOn),
      contractEnd: s.contractEnd ? isoDay(s.contractEnd) : "",
      salary: String(Number(s.salary)),
      employment: statusLabel[s.status],
      leftOn: s.leftOn ? isoDay(s.leftOn) : "",
    },
  }
}

const write = {
  module: "core" as const,
  permission: { module: "staff" as const, level: "full" as const },
}

export function createStaffFor(
  ctx: Context,
  raw: unknown,
): Promise<
  ActionResult<{
    id: string
    inviteUserId: string | null
    /** The login's role, when one was given. */
    role: string | null
  }>
> {
  return runAction(
    ctx,
    {
      ...write,
      input: staffSchema,
      audit: (input, s) => ({
        action: "create",
        module: "staff",
        recordType: "staff",
        recordId: s.id,
        summary: s.role
          ? `Staff member added and invited (${s.role}): ${input.name}`
          : `Staff member added: ${input.name}`,
      }),
    },
    async ({ tx }, input) => {
      const email = input.email.toLowerCase()
      const person = { name: input.name, email, phone: input.phone }
      let role: string | null = null
      let userId: string
      if (input.loginRole) {
        await requireAccessManager(ctx)
        role = (await officeRole(tx, input.loginRole, "loginRole")).label
        userId = (
          await inviteLogin(tx, ctx.tenantId, {
            ...person,
            roleKey: input.loginRole,
          })
        ).id
      } else {
        // No login, but still on HR and payroll.
        userId = (await recordOnlyMember(tx, ctx.tenantId, person)).id
      }
      const member = await tx.staffMember.create({
        data: {
          tenantId: ctx.tenantId,
          userId,
          name: input.name,
          designation: input.designation,
          department: input.department,
          email,
          phone: input.phone,
          joinedOn: new Date(input.joined),
          contractEnd: input.contractEnd ? new Date(input.contractEnd) : null,
          salary: Number(input.salary),
        },
        select: { id: true },
      })
      // The membership to invite, when a login was asked for.
      return { id: member.id, inviteUserId: role ? userId : null, role }
    },
    raw,
  )
}

export function updateStaffFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: staffUpdateSchema,
      audit: (input) => ({
        action: "update",
        module: "staff",
        recordType: "staff",
        recordId: input.id,
        summary: `Staff member updated: ${input.name}`,
        changes: input,
      }),
    },
    async ({ tx }, input) => {
      const member = await tx.staffMember.findFirst({
        where: { id: input.id },
      })
      if (!member) throw new ActionError("This staff member no longer exists.")
      // With a contract in force, pay and its end date are changed there.
      const contract =
        member.userId &&
        (await tx.contract.findFirst({
          where: {
            userId: member.userId,
            startDate: { lte: new Date(campusToday()) },
          },
          select: { id: true },
        }))
      const pay = contract
        ? {}
        : {
            salary: Number(input.salary),
            contractEnd: input.contractEnd ? new Date(input.contractEnd) : null,
          }
      if (
        member.userId === ctx.viewer!.membershipId &&
        !isAdmin(ctx) &&
        ((pay.salary !== undefined && pay.salary !== Number(member.salary)) ||
          input.joined !== isoDay(member.joinedOn))
      )
        throw new ActionError(
          "You can't change your own salary or joining date. Ask an admin to do it.",
        )
      const email = input.email.toLowerCase()
      if (member.userId)
        await assertLoginFree(tx, email, input.phone, member.userId)

      await tx.staffMember.update({
        where: { id: member.id },
        data: {
          name: input.name,
          designation: input.designation,
          department: input.department,
          email,
          phone: input.phone,
          joinedOn: new Date(input.joined),
          ...pay,
          status: fromStatus[input.status],
          leftOn: leavingDate(input, member),
        },
      })
      if (member.userId)
        await syncLogin(tx, member.userId, {
          name: input.name,
          email,
          phone: input.phone,
          inactive: input.status === "Inactive",
        })
      return { id: member.id }
    },
    raw,
  )
}

export const staffLoginSchema = z.object({
  id: z.string().min(1),
  role: z.string().min(1, "Choose a role.").max(60),
})

/**
 * Turns a record-only staff member (HR and payroll only) into an invited
 * login with a role. The invite link is sent next. Admins only.
 */
export function giveStaffLoginFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ userId: string; role: string }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: staffLoginSchema,
      audit: (input, r) => ({
        action: "update",
        module: "users",
        recordType: "user",
        recordId: r.userId,
        summary: `Login given to staff member (${r.role})`,
      }),
    },
    async ({ tx }, input) => {
      await requireAccessManager(ctx)
      const member = await tx.staffMember.findFirst({
        where: { id: input.id },
        select: {
          userId: true,
          status: true,
          user: { select: { status: true } },
        },
      })
      if (!member?.userId)
        throw new ActionError("This staff member no longer exists.")
      if (member.user?.status !== "NO_LOGIN")
        throw new ActionError("This staff member already has a login.")
      if (member.status === "INACTIVE")
        throw new ActionError("Make the staff member active first.")
      const role = await officeRole(tx, input.role)
      await tx.user.update({
        where: { id: member.userId },
        data: { status: "INVITED", roleId: role.id },
      })
      return { userId: member.userId, role: role.label }
    },
    raw,
  )
}

/** Deletes a staff member added by mistake; anyone with history is refused. */
export const deleteStaffFor = adminDelete(
  {
    module: "core",
    permission: "staff",
    recordType: "staff",
    what: "Staff member",
  },
  async (ctx, id) => {
    const found = await ctx.tx.staffMember.findFirst({
      where: { id },
      select: { id: true, name: true, userId: true },
    })
    if (!found) throw new ActionError("This staff member no longer exists.")
    await deletePerson(ctx, found, {
      instead: "Edit them and set the status to Inactive instead.",
      remove: () => ctx.tx.staffMember.delete({ where: { id } }),
    })
    return found.name
  },
)
