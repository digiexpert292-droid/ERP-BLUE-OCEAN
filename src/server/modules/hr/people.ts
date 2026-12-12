import "server-only"
import type { Employee, PayBasis } from "@/lib/hr-rules"
import type { Context } from "@/server/context/context"
import type { TenantDb, TenantTx } from "@/server/db/tenant-scope"
import { requirePermission } from "@/server/guards/guards"

// The people HR works with: active staff members and trainers with a
// membership, a login or a record-only one for staff such as a guard (Call 1). Pay comes from the latest contract, else the staff or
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

/** The latest contract of each user, newest first. */
export async function latestContracts(db: Db, userIds?: string[]) {
  const rows = await db.contract.findMany({
    where: userIds ? { userId: { in: userIds } } : {},
    orderBy: [{ startDate: "desc" }, { createdAt: "desc" }],
  })
  const latest = new Map<string, (typeof rows)[number]>()
  for (const c of rows) if (!latest.has(c.userId)) latest.set(c.userId, c)
  return latest
}

/** Everyone on HR (no permission check; callers check). */
export async function loadPeople(
  db: Db,
  only?: { userId: string },
): Promise<Employee[]> {
  const where = {
    userId: only ? only.userId : { not: null },
    status: { not: "INACTIVE" as const },
  }
  const user = { select: { status: true } }
  const [staff, trainers] = await Promise.all([
    db.staffMember.findMany({ where, include: { user } }),
    db.trainer.findMany({ where, include: { user } }),
  ])
  const ids = [...staff, ...trainers].map((p) => p.userId!)
  const contracts = await latestContracts(db, ids)
  const status = (s: keyof typeof statusLabel, u: { status: string } | null) =>
    s === "ACTIVE" && u?.status === "INVITED" ? "Invited" : statusLabel[s]
  const num = (v: unknown) => (v == null ? undefined : Number(v))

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
        status: status(t.status, t.user),
        bank: c?.bankAccount ?? "",
        recordId: t.id,
        href: `/admin/trainers/${t.id}`,
      }
    }),
  ]
  return people.sort((a, b) => a.name.localeCompare(b.name))
}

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
