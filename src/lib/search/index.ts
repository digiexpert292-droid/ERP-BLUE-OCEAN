import "server-only"
import { moduleForPath, type ModuleId } from "@/lib/modules"
import { filterNav } from "@/lib/nav-filter"
import { navigation, type Portal } from "@/lib/navigation"
import { portalForRole } from "@/lib/rbac"
import type { SearchItem } from "@/lib/search-rules"
import type { InstituteType } from "@/lib/tenancy"
import type { Context } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import { canReadFees } from "@/server/modules/fees/access"

// Search index for the topbar palette, built per request. People and batches
// come from the database, matched on the query (records go to admin roles by
// permission; a trainer sees their own batches and students).

/** Most records per kind before ranking. */
const LIMIT = 20

const owned = (href: string): ModuleId | undefined =>
  moduleForPath(href) ?? undefined

function pagesFor(
  portal: Portal,
  enabled: Set<ModuleId>,
  type: InstituteType,
): SearchItem[] {
  const seen = new Set<string>()
  return filterNav(navigation[portal], enabled, type).flatMap((g) =>
    g.items.flatMap((item) =>
      [item, ...(item.items ?? [])]
        .filter((l) => !seen.has(l.href) && seen.add(l.href))
        .map((l): SearchItem => ({
          kind: "Pages",
          id: l.href,
          title: l.title === "Overview" ? `${item.title} overview` : l.title,
          detail: g.label,
          href: l.href,
          module: owned(l.href),
        })),
    ),
  )
}

const like = (q: string) => ({ contains: q, mode: "insensitive" as const })

async function adminRecords(ctx: Context, q: string): Promise<SearchItem[]> {
  const [students, staff, batches, fees] = await Promise.all([
    canDo(ctx, "students", "view"),
    canDo(ctx, "staff", "view"),
    canDo(ctx, "courses", "view"),
    canReadFees(ctx),
  ])
  const [studentRows, staffRows, trainerRows, batchRows, invoiceRows] =
    await Promise.all([
      students
        ? ctx.db.student.findMany({
            where: {
              OR: [
                { name: like(q) },
                { studentNo: like(q) },
                { email: like(q) },
              ],
            },
            take: LIMIT,
            select: { id: true, name: true, studentNo: true, status: true },
          })
        : [],
      staff
        ? ctx.db.staffMember.findMany({
            where: {
              OR: [
                { name: like(q) },
                { email: like(q) },
                { designation: like(q) },
              ],
            },
            take: LIMIT,
            select: {
              id: true,
              name: true,
              designation: true,
              department: true,
            },
          })
        : [],
      staff
        ? ctx.db.trainer.findMany({
            where: {
              OR: [
                { name: like(q) },
                { email: like(q) },
                { subjects: like(q) },
              ],
            },
            take: LIMIT,
            select: { id: true, name: true, subjects: true },
          })
        : [],
      batches
        ? ctx.db.batch.findMany({
            where: { OR: [{ code: like(q) }, { course: { name: like(q) } }] },
            take: LIMIT,
            select: {
              id: true,
              code: true,
              course: { select: { name: true } },
            },
          })
        : [],
      fees
        ? ctx.db.invoice.findMany({
            where: {
              OR: [{ number: like(q) }, { student: { name: like(q) } }],
            },
            take: LIMIT,
            orderBy: { issuedOn: "desc" },
            select: {
              id: true,
              number: true,
              status: true,
              student: { select: { name: true } },
            },
          })
        : [],
    ])

  return [
    ...studentRows.map((s): SearchItem => ({
      kind: "Students",
      id: s.studentNo,
      title: s.name,
      detail: `${s.studentNo} · ${s.status.charAt(0)}${s.status.slice(1).toLowerCase().replace("_", " ")}`,
      href: `/admin/students/${s.id}`,
    })),
    ...staffRows.map((s): SearchItem => ({
      kind: "Staff",
      id: s.id,
      title: s.name,
      detail: `${s.designation} · ${s.department}`,
      href: `/admin/staff/${s.id}`,
    })),
    ...trainerRows.map((t): SearchItem => ({
      kind: "Staff",
      id: t.id,
      title: t.name,
      detail: `Trainer · ${t.subjects}`,
      href: `/admin/trainers/${t.id}`,
    })),
    ...batchRows.map((b): SearchItem => ({
      kind: "Batches",
      id: b.code,
      title: b.code,
      detail: b.course.name,
      href: `/admin/batches/${b.id}`,
    })),
    ...invoiceRows.map((i): SearchItem => ({
      kind: "Invoices",
      id: i.number,
      title: i.number,
      detail: `${i.student.name} · ${i.status.charAt(0)}${i.status.slice(1).toLowerCase()}`,
      href: `/admin/finance/invoices/${i.id}`,
      module: owned("/admin/finance/invoices"),
    })),
  ]
}

/** A trainer finds only their own batches and the students in them. */
async function trainerRecords(ctx: Context, q: string): Promise<SearchItem[]> {
  const userId = ctx.viewer?.membershipId
  if (!userId) return []
  const mine = { trainers: { some: { trainer: { userId } } } }
  const [batches, students] = await Promise.all([
    ctx.db.batch.findMany({
      where: {
        ...mine,
        OR: [{ code: like(q) }, { course: { name: like(q) } }],
      },
      take: LIMIT,
      select: { code: true, course: { select: { name: true } } },
    }),
    ctx.db.enrolment.findMany({
      where: {
        status: { not: "CANCELLED" },
        batch: mine,
        student: { OR: [{ name: like(q) }, { studentNo: like(q) }] },
      },
      take: LIMIT,
      select: {
        batch: { select: { code: true } },
        student: { select: { name: true, studentNo: true } },
      },
    }),
  ])
  return [
    ...batches.map((b): SearchItem => ({
      kind: "Batches",
      id: b.code,
      title: b.code,
      detail: b.course.name,
      href: "/trainer/batches",
    })),
    ...students.map((e): SearchItem => ({
      kind: "Students",
      id: e.student.studentNo,
      title: e.student.name,
      detail: `${e.student.studentNo} · ${e.batch.code}`,
      href: "/trainer/batches",
    })),
  ]
}

export async function buildIndex(
  ctx: Context,
  query: string,
  type: InstituteType,
): Promise<SearchItem[]> {
  if (!ctx.viewer) return []
  const enabled = new Set(ctx.modules)
  const portal = portalForRole(ctx.viewer.role)
  const pages = pagesFor(portal, enabled, type)
  const q = query.trim()
  if (portal === "admin") return [...pages, ...(await adminRecords(ctx, q))]
  if (portal === "trainer") return [...pages, ...(await trainerRecords(ctx, q))]
  return pages
}
