import "server-only"
import type { Employee, PayBasis } from "@/lib/hr-rules"
import { actingRole, portalForRole } from "@/lib/rbac"
import { campusToday } from "@/lib/time"
import type { Context } from "@/server/context/context"
import type { TenantDb, TenantTx } from "@/server/db/tenant-scope"
import { requirePermission } from "@/server/guards/guards"
import { usersWithFull } from "@/server/people/full-access"

// The people HR works with: active staff members and trainers with a
// membership, a login or a record-only one for staff such as a guard (Call 1). Pay comes from the contract in force, else the staff or
// trainer record with no allowances (Call 2).

export const isoDay = (d: Date) => d.toISOString().slice(0, 10)
export const dateOf = (iso: string) => new Date(`${iso}T00:00:00.000Z`)

type Db = TenantDb | TenantTx

const statusLabel = {
  ACTIVE: "Active",
  ON_LEAVE: "On leave",
  INACTIVE: "Inactive",
} as const

const basisLabel: Record<"MONTHLY" | "HOURLY", PayBasis> = {
  MONTHLY: "Monthly",
  HOURLY: "Hourly",
}

/**
 * Each user's contract in force on a day (the latest one that has started)
 * and their next one, if terms that start later are already saved.
 */
export async function contractsOn(db: Db, day: string, userIds: string[]) {
  const rows = await db.contract.findMany({
    where: { userId: { in: userIds } },
    orderBy: [{ startDate: "desc" }, { createdAt: "desc" }],
  })
  type Row = (typeof rows)[number]
  const current = new Map<string, Row>()
  const next = new Map<string, Row>()
  for (const c of rows) {
    if (isoDay(c.startDate) <= day) {
      if (!current.has(c.userId)) current.set(c.userId, c)
      continue
    }
    // Newest first: keep moving to an earlier start, not to an older copy.
    const n = next.get(c.userId)
    if (!n || c.startDate < n.startDate) next.set(c.userId, c)
  }
  return { current, next }
}

/** The latest saved contract of each user, also one that starts later. */
export async function latestContracts(db: Db, userIds?: string[]) {
  const rows = await db.contract.findMany({
    where: userIds ? { userId: { in: userIds } } : {},
    orderBy: [{ startDate: "desc" }, { createdAt: "desc" }],
  })
  const latest = new Map<string, (typeof rows)[number]>()
  for (const c of rows) if (!latest.has(c.userId)) latest.set(c.userId, c)
  return latest
}

/**
 * Everyone on HR (no permission check; callers check). `on` is the day whose
 * contract terms are used (today by default); `left` also returns people who
 * have left, so old payslips and leave keep their names.
 */
export async function loadPeople(
  db: Db,
  opts: { userId?: string; on?: string; left?: boolean } = {},
): Promise<Employee[]> {
  const where = {
    userId: opts.userId ?? { not: null },
    ...(opts.left ? {} : { status: { not: "INACTIVE" as const } }),
  }
  const user = { select: { status: true } }
  const [staff, trainers] = await Promise.all([
    db.staffMember.findMany({ where, include: { user } }),
    db.trainer.findMany({ where, include: { user } }),
  ])
  const ids = [...staff, ...trainers].map((p) => p.userId!)
  const { current: contracts, next: later } = await contractsOn(
    db,
    opts.on ?? campusToday(),
    ids,
  )
  const status = (s: keyof typeof statusLabel, u: { status: string } | null) =>
    s === "ACTIVE" && u?.status === "INVITED" ? "Invited" : statusLabel[s]
  const num = (v: unknown) => (v == null ? undefined : Number(v))
  const day = (d: Date | null) => (d ? isoDay(d) : undefined)

  const people: Employee[] = [
    ...staff.map((s): Employee => {
      const c = contracts.get(s.userId!)
      const payBasis = c ? basisLabel[c.payBasis] : "Monthly"
      return {
        id: s.userId!,
        name: s.name,
        kind: "Staff",
        designation: c?.designation ?? s.designation,
        department: s.department,
        payBasis,
        salary: c ? num(c.salary) : Number(s.salary),
        rate: c ? num(c.hourlyRate) : undefined,
        allowances: c ? Number(c.allowances) : 0,
        joined: isoDay(s.joinedOn),
        left: day(s.leftOn),
        // The record's own end date counts until there is a contract.
        contractEnd: c
          ? day(c.endDate)
          : later.has(s.userId!)
            ? undefined
            : day(s.contractEnd),
        hasContract: Boolean(c),
        status: status(s.status, s.user),
        bank: c?.bankAccount ?? "",
        recordId: s.id,
        href: `/admin/staff/${s.id}`,
      }
    }),
    ...trainers.map((t): Employee => {
      const c = contracts.get(t.userId!)
      const payBasis = c
        ? basisLabel[c.payBasis]
        : t.monthlySalary
          ? "Monthly"
          : "Hourly"
      return {
        id: t.userId!,
        name: t.name,
        kind: "Trainer",
        designation:
          c?.designation ??
          (t.contractType === "VISITING" ? "Visiting trainer" : "Trainer"),
        department: "Academics",
        payBasis,
        salary: c ? num(c.salary) : num(t.monthlySalary),
        rate: c ? num(c.hourlyRate) : Number(t.ratePerHour),
        allowances: c ? Number(c.allowances) : 0,
        joined: isoDay(t.joinedOn),
        left: day(t.leftOn),
        contractEnd: day(c?.endDate ?? null),
        hasContract: Boolean(c),
        status: status(t.status, t.user),
        bank: c?.bankAccount ?? "",
        recordId: t.id,
        href: `/admin/trainers/${t.id}`,
      }
    }),
  ]
  // Someone who left one job and holds another is shown by the one they hold.
  const held = new Set(
    people.filter((p) => p.status !== statusLabel.INACTIVE).map((p) => p.id),
  )
  return people
    .filter((p) => p.status !== statusLabel.INACTIVE || !held.has(p.id))
    .sort((a, b) => a.name.localeCompare(b.name))
}

/** Where each person sees their own leave and payslips, for notice links. */
export async function ownHrLinks(db: Db, userIds: string[]) {
  const users = await db.user.findMany({
    where: { id: { in: userIds } },
    select: { id: true, role: { select: { key: true, base: true } } },
  })
  const links = new Map(
    users.map((u) => {
      const role = actingRole(u.role)
      return [
        u.id,
        role && portalForRole(role) === "trainer"
          ? "/trainer/leave-pay"
          : "/admin/my-leave",
      ] as const
    }),
  )
  return (userId: string) => links.get(userId)
}

/** Logins that may decide HR matters ("staff" full), for notices. */
export const hrDesk = (tx: TenantTx): Promise<string[]> =>
  usersWithFull(tx, "staff")

/** Staff and trainers on HR. Needs "staff" view. */
export async function hrPeople(ctx: Context): Promise<Employee[]> {
  await requirePermission(ctx, "staff", "view")
  return loadPeople(ctx.db)
}

/** The viewer's own HR record, or null (no staff or trainer record). */
export async function hrSelf(ctx: Context): Promise<Employee | null> {
  if (!ctx.viewer) return null
  const [me] = await loadPeople(ctx.db, { userId: ctx.viewer.membershipId })
  return me ?? null
}
