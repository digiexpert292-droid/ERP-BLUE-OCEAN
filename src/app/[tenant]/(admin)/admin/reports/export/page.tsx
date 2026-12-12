import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { ExportBuilder } from "@/components/reports/export-builder"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import { listExpenses } from "@/server/modules/accounting/expenses"
import { certificateRegister } from "@/server/modules/certificates/register"
import { transcriptRows } from "@/server/modules/exams/transcripts"
import { payrollExport } from "@/server/modules/hr/payroll"
import { canReadFees } from "@/server/modules/fees/access"
import { listInvoices } from "@/server/modules/fees/invoices"
import { listPayments } from "@/server/modules/fees/payments"
import { listStudents } from "@/server/modules/students/students"

export const metadata: Metadata = { title: "Custom export" }

async function Builder() {
  // Every dataset reads the database, limited to what the viewer may see.
  const ctx = await getContext()
  const expenses = (await canDo(ctx, "expenses", "view"))
    ? await listExpenses(ctx)
    : []
  const seesPayroll =
    (await canDo(ctx, "staff", "view")) ||
    (await canDo(ctx, "expenses", "view"))
  const fees = await canReadFees(ctx)
  const [students, invoices, payments, standing, register, payroll] =
    await Promise.all([
      (await canDo(ctx, "students", "view")) ? listStudents(ctx) : [],
      fees ? listInvoices(ctx) : [],
      fees ? listPayments(ctx) : [],
      (await canDo(ctx, "exams", "full")) ? transcriptRows(ctx) : [],
      (await canDo(ctx, "certificates", "full"))
        ? certificateRegister(ctx).then((r) => r.rows)
        : [],
      seesPayroll ? payrollExport(ctx) : [],
    ])
  const datasets = [
    {
      key: "students",
      label: "Students",
      description: "Profile, batch, attendance, fee position",
      rows: students.map((s) => ({
        "Student ID": s.studentNo,
        Name: s.name,
        Programme: s.programme,
        Batch: s.batch,
        Intake: s.intake,
        Status: s.status,
        "Attendance %": s.attendance,
        "Fee status": s.feeStatus,
        Balance: s.balance,
      })),
    },
    {
      key: "results",
      label: "Results summary",
      description: "Units passed, credits and overall award",
      rows: standing.map((s) => ({
        Name: s.name,
        Batch: s.batch,
        Programme: s.programme,
        Units: s.units,
        "Credits earned": s.credits,
        "Average %": s.average ?? "",
        Award: s.award,
      })),
    },
    {
      key: "invoices",
      label: "Invoices",
      description: "Totals, paid and balance per invoice",
      rows: invoices.map((i) => ({
        Invoice: i.number,
        "Student ID": i.studentNo,
        Student: i.student,
        Course: i.course,
        Batch: i.batch,
        Issued: i.issued,
        Total: i.total,
        Paid: i.paid,
        Balance: i.balance,
        Status: i.status,
      })),
    },
    {
      key: "payments",
      label: "Payments",
      description: "Every receipt with method and reference",
      rows: payments.map((p) => ({
        Receipt: p.receipt,
        Date: p.date,
        Invoice: p.invoiceNumber,
        Student: p.student,
        Amount: p.amount,
        Method: p.method,
        Reference: p.reference ?? "",
        "Recorded by": p.recordedBy,
        Void: p.voided ? "Yes" : "No",
      })),
    },
    {
      key: "expenses",
      label: "Expenses",
      description: "Spending by category and vendor",
      rows: expenses.map((e) => ({
        Number: e.number,
        Date: e.date,
        Category: e.category,
        Description: e.description,
        Vendor: e.vendor,
        Currency: e.currency,
        Amount: e.amount,
        Method: e.method,
        Void: e.voided ? "Yes" : "No",
      })),
    },
    {
      key: "payroll",
      label: "Payroll",
      description: "Every payslip, all months",
      rows: payroll,
    },
    {
      key: "certificates",
      label: "Certificates",
      description: "Register with status",
      rows: register.map((c) => ({
        Number: c.number,
        "Student ID": c.studentNo,
        Name: c.studentName,
        Course: c.course,
        Award: c.award ?? "",
        Issued: c.issued,
        Status: c.status,
      })),
    },
  ]
  return <ExportBuilder datasets={datasets} />
}

export default function ExportPage() {
  return (
    <>
      <PageHeader
        title="Custom export"
        description="Pick the data you need and download it as an Excel workbook or CSV. Report pages also have Excel and PDF buttons."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Builder />
      </Suspense>
    </>
  )
}
