import "server-only"
import type { Context } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import { listStudents, type StudentListRow } from "./students"

// Student numbers for the admin dashboards (owner and front desk). Someone
// without "students" access gets zeros and empty lists rather than an error.

export type StudentNumbers = {
  active: number
  waiting: number
  pendingPayment: number
  docsToCheck: { id: string; name: string; studentNo: string; docs: string }[]
  recent: StudentListRow[]
}

const EMPTY: StudentNumbers = {
  active: 0,
  waiting: 0,
  pendingPayment: 0,
  docsToCheck: [],
  recent: [],
}

export async function studentNumbers(ctx: Context): Promise<StudentNumbers> {
  if (!(await canDo(ctx, "students", "view"))) return EMPTY
  const [students, pendingPayment, docs] = await Promise.all([
    listStudents(ctx),
    ctx.db.enrolment.count({ where: { status: "PENDING_PAYMENT" } }),
    ctx.db.student.findMany({
      where: {
        status: { not: "WITHDRAWN" },
        documents: { some: { status: { not: "VERIFIED" } } },
      },
      orderBy: { name: "asc" },
      take: 8,
      select: {
        id: true,
        name: true,
        studentNo: true,
        documents: {
          where: { status: { not: "VERIFIED" } },
          select: { title: true, status: true },
        },
      },
    }),
  ])
  return {
    active: students.filter((s) => s.status === "Active").length,
    waiting: students.filter(
      (s) => s.status === "Not enrolled" || s.status === "Awaiting payment",
    ).length,
    pendingPayment,
    docsToCheck: docs.map((s) => ({
      id: s.id,
      name: s.name,
      studentNo: s.studentNo,
      docs: s.documents
        .map((d) => `${d.title} (${d.status.toLowerCase()})`)
        .join(", "),
    })),
    recent: students.slice(0, 8),
  }
}
