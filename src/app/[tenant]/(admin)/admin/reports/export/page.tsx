import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { ExportBuilder } from "@/components/reports/export-builder"
import { batchById, courseById, programmeOf } from "@/lib/mock/academics"
import { certificates, overallAward } from "@/lib/mock/exams"
import { expenses, feeSummaryFor, invoices, payments } from "@/lib/mock/finance"
import { employeeById, payrollRuns } from "@/lib/mock/hr"
import { studentById, students } from "@/lib/mock/people"

export const metadata: Metadata = { title: "Custom export" }

export default function ExportPage() {
  const name = (id: string) => studentById(id)?.name ?? id
  const datasets = [
    {
      key: "students",
      label: "Students",
      description: "Profile, batch, attendance, fee position",
      rows: students.map((s) => {
        const b = batchById(s.batchId)
        const fee = feeSummaryFor(s)
        return {
          "Student ID": s.id,
          Name: s.name,
          "Father's name": s.fatherName,
          Phone: s.phone,
          Email: s.email,
          City: s.city,
          Programme: programmeOf(b.courseId).short,
          Course: courseById(b.courseId).name,
          Batch: b.code,
          Status: s.status,
          "Attendance %": s.attendance,
          "Fee status": fee.status,
          Currency: fee.currency,
          Balance: fee.balance,
        }
      }),
    },
    {
      key: "results",
      label: "Results summary",
      description: "Units passed, credits and overall award",
      rows: students
        .filter((s) => s.status !== "Enrolled" && s.status !== "Withdrawn")
        .map((s) => {
          const a = overallAward(s)
          return {
            "Student ID": s.id,
            Name: s.name,
            Batch: batchById(s.batchId).code,
            "Units passed": a.passedUnits,
            "Units total": a.totalUnits,
            "Credits earned": a.creditsEarned,
            "Average %": a.average ?? "",
            Award: a.award ?? "In progress",
          }
        }),
    },
    {
      key: "invoices",
      label: "Invoices",
      description: "Totals, paid and balance per invoice",
      rows: invoices.map((i) => ({
        Invoice: i.id,
        "Student ID": i.studentId,
        Student: name(i.studentId),
        Batch: batchById(i.batchId).code,
        Issued: i.issued,
        Currency: i.currency,
        Total: i.total,
        Discount: i.discount,
        "Late fees": i.lateFees,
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
        Invoice: p.invoiceId,
        Student: name(p.studentId),
        Currency: p.currency,
        Amount: p.amount,
        Method: p.method,
        Reference: p.reference ?? "",
        "Recorded by": p.recordedBy,
      })),
    },
    {
      key: "expenses",
      label: "Expenses",
      description: "Spending by category and vendor",
      rows: expenses.map((e) => ({
        Number: e.id,
        Date: e.date,
        Category: e.category,
        Description: e.description,
        Vendor: e.vendor,
        Amount: e.amount,
        Method: e.method,
        "Bill attached": e.hasReceipt ? "Yes" : "No",
      })),
    },
    {
      key: "payroll",
      label: "Payroll",
      description: "Every payslip, all months",
      rows: payrollRuns.flatMap((r) =>
        r.payslips.map((p) => ({
          Month: r.month,
          Payslip: p.number,
          Name: employeeById(p.employeeId)!.name,
          Basis: p.payBasis,
          Hours: p.hours ?? "",
          Gross: p.gross,
          Tax: p.tax,
          Net: p.net,
          Status: r.status,
        })),
      ),
    },
    {
      key: "certificates",
      label: "Certificates",
      description: "Register with status",
      rows: certificates.map((c) => ({
        Number: c.number,
        "Student ID": c.studentId,
        Name: c.studentName,
        Course: c.course,
        Award: c.award ?? "",
        Issued: c.issued,
        Status: c.status,
      })),
    },
  ]
  return (
    <>
      <PageHeader
        title="Custom export"
        description="Pick the data you need and download it as an Excel workbook or CSV. Report pages also have Excel and PDF buttons."
      />
      <ExportBuilder datasets={datasets} />
    </>
  )
}
