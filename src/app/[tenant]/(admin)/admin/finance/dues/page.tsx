import type { Metadata } from "next"
import Link from "next/link"
import { AlertTriangle, CalendarClock, Gavel, WalletCards } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { SectionTitle } from "@/components/shared/info-list"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { DuesManager } from "@/components/finance/dues-manager"
import { batchById } from "@/lib/mock/academics"
import { dues, feePlans, invoiceById, toPkr } from "@/lib/mock/finance"
import { studentById } from "@/lib/mock/people"
import { formatMoney } from "@/lib/format"
import { TODAY, addDays } from "@/lib/time"

export const metadata: Metadata = { title: "Dues & overdue" }

export default function DuesPage() {
  const rows = dues.map((d) => {
    const s = studentById(d.studentId)!
    return {
      ...d,
      student: s.name,
      phone: s.phone,
      batch: batchById(invoiceById(d.invoiceId)!.batchId).code,
    }
  })
  const overdue = dues.filter((d) => d.status === "Overdue")
  const soon = dues.filter(
    (d) => d.status !== "Overdue" && d.due <= addDays(TODAY, 30),
  )
  const pkr = (list: typeof dues) =>
    list.reduce((n, d) => n + toPkr(d.outstanding, d.currency), 0)
  const lateFees = overdue.reduce((n, d) => n + toPkr(d.lateFee, d.currency), 0)
  const pkrPlan = feePlans.find((p) => p.currency === "PKR")!

  return (
    <>
      <PageHeader
        title="Dues & overdue"
        description="Unpaid instalments. Select students to send fee reminders."
      />
      <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Overdue"
          value={formatMoney(pkr(overdue))}
          icon={AlertTriangle}
          tone="danger"
          hint={`${overdue.length} instalments`}
        />
        <StatCard
          label="Due in 30 days"
          value={formatMoney(pkr(soon))}
          icon={CalendarClock}
          tone="warning"
          hint={`${soon.length} instalments`}
        />
        <StatCard
          label="All outstanding"
          value={formatMoney(pkr(dues))}
          icon={WalletCards}
          tone="ocean"
          hint="PKR equivalent"
        />
        <StatCard
          label="Late fees added"
          value={formatMoney(lateFees)}
          icon={Gavel}
          hint="on overdue instalments"
        />
      </div>
      <div className="grid gap-6 xl:grid-cols-[1fr_300px]">
        <DuesManager rows={rows} />
        <Card className="h-fit">
          <CardContent className="grid gap-4 text-sm">
            <SectionTitle
              title="Reminder & late-fee rules"
              description="Run automatically every morning."
            />
            <ul className="grid gap-3">
              <li>
                <p className="font-medium">3 days before due</p>
                <p className="text-muted-foreground">
                  “Fee due” reminder to student and guardian.
                </p>
              </li>
              <li>
                <p className="font-medium">On the due date</p>
                <p className="text-muted-foreground">
                  Second reminder; shows on the student dashboard.
                </p>
              </li>
              <li>
                <p className="font-medium">
                  After {pkrPlan.graceDays} days overdue
                </p>
                <p className="text-muted-foreground">
                  Late fee added once ({formatMoney(pkrPlan.lateFee)} · SAR 50 ·
                  EUR 15, set per fee plan) and Accounts is alerted.
                </p>
              </li>
            </ul>
            <p className="text-xs text-muted-foreground">
              Change channels and timing in{" "}
              <Link
                href="/admin/notifications"
                className="text-ocean-600 hover:underline dark:text-wave-400"
              >
                notification rules
              </Link>{" "}
              and late fees in{" "}
              <Link
                href="/admin/finance/fee-plans"
                className="text-ocean-600 hover:underline dark:text-wave-400"
              >
                fee plans
              </Link>
              .
            </p>
          </CardContent>
        </Card>
      </div>
    </>
  )
}
