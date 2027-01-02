import type { Metadata } from "next"
import { Suspense } from "react"
import Link from "next/link"
import {
  CalendarCheck,
  ChevronRight,
  Download,
  GraduationCap,
  Presentation,
  Wallet,
} from "lucide-react"
import { Card } from "@/components/ui/card"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { permissionForPath } from "@/lib/nav-permissions"
import { getContext } from "@/server/context/context"
import { blockedModules } from "@/server/guards/guards"

export const metadata: Metadata = { title: "Reports" }

const reports = [
  {
    href: "/admin/reports/academic",
    icon: GraduationCap,
    title: "Academic",
    text: "Pass rates, grades by programme, units and external exams.",
  },
  {
    href: "/admin/reports/attendance",
    icon: CalendarCheck,
    title: "Attendance",
    text: "Students by programme and batch, staff check-ins.",
  },
  {
    href: "/admin/reports/finance",
    icon: Wallet,
    title: "Finance",
    text: "Income vs expense with payroll, by programme and category.",
  },
  {
    href: "/admin/reports/trainer",
    icon: Presentation,
    title: "Trainer",
    text: "Hours taught, batch attendance, pass rates, leave and pay.",
  },
  {
    href: "/admin/reports/export",
    icon: Download,
    title: "Custom export",
    text: "Students, results, invoices, payments, payroll and more to Excel.",
  },
]

/** Only the reports this person may open. */
async function Reports() {
  const blocked = await blockedModules(await getContext())
  const open = reports.filter((r) => {
    const needed = permissionForPath(r.href)
    return !needed || !blocked.includes(needed)
  })
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {open.map((r) => (
        <Link key={r.href} href={r.href} className="group">
          <Card className="h-full flex-row items-start gap-4 p-5 transition-colors group-hover:bg-accent/40">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-wave-100 text-navy-700 dark:bg-wave-400/15 dark:text-wave-400">
              <r.icon className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{r.title}</span>
              <span className="block text-sm text-muted-foreground">
                {r.text}
              </span>
            </span>
            <ChevronRight className="mt-1 size-4 text-muted-foreground" />
          </Card>
        </Link>
      ))}
    </div>
  )
}

export default function ReportsPage() {
  return (
    <>
      <PageHeader
        title="Reports"
        description="Every report downloads to Excel and prints or saves as PDF."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Reports />
      </Suspense>
    </>
  )
}
