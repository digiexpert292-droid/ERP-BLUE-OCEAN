"use client"

import Link from "next/link"
import type { ColumnDef } from "@tanstack/react-table"
import { DataTable, SortableHeader } from "@/components/shared/data-table"
import { PersonCell } from "@/components/shared/person-cell"
import { StatusBadge } from "@/components/shared/status-badge"
import { invoiceTone } from "@/components/finance/shared"
import {
  paymentMethods,
  type InvoiceStatusLabel,
  type PaymentMethod,
} from "@/lib/finance-rules"
import { formatMoney, type Currency } from "@/lib/format"
import { formatDate } from "@/lib/time"

const linkClass =
  "font-mono text-xs font-medium hover:text-ocean-500 dark:hover:text-wave-400"

export type InvoiceRow = {
  id: string
  /** Printed number, e.g. INV-2026-0001. */
  number: string
  studentId: string
  studentNo: string
  student: string
  course: string
  batch: string
  issued: string
  currency: Currency
  total: number
  paid: number
  balance: number
  nextDue?: string
  status: InvoiceStatusLabel
}

const invoiceColumns: ColumnDef<InvoiceRow>[] = [
  {
    accessorKey: "number",
    header: ({ column }) => <SortableHeader column={column} title="Invoice" />,
    meta: { label: "Invoice" },
    cell: ({ row }) => (
      <Link
        href={`/admin/finance/invoices/${row.original.id}`}
        className={linkClass}
      >
        {row.original.number}
      </Link>
    ),
  },
  {
    accessorKey: "student",
    header: "Student",
    cell: ({ row }) => (
      <PersonCell
        name={row.original.student}
        sub={row.original.studentNo}
        href={`/admin/students/${row.original.studentId}`}
      />
    ),
  },
  { accessorKey: "studentNo", header: "Student ID" },
  {
    accessorKey: "batch",
    header: "Batch",
    filterFn: "equalsString",
    cell: ({ row }) => (
      <div className="leading-tight">
        <p>{row.original.batch}</p>
        <p className="max-w-48 truncate text-xs text-muted-foreground">
          {row.original.course}
        </p>
      </div>
    ),
  },
  { accessorKey: "course", header: "Course" },
  {
    accessorKey: "issued",
    header: ({ column }) => <SortableHeader column={column} title="Issued" />,
    meta: { label: "Issued" },
    cell: ({ getValue }) => (
      <span className="whitespace-nowrap text-muted-foreground">
        {formatDate(getValue<string>())}
      </span>
    ),
  },
  { accessorKey: "currency", header: "Currency", filterFn: "equalsString" },
  {
    accessorKey: "total",
    header: ({ column }) => <SortableHeader column={column} title="Total" />,
    meta: { label: "Total" },
    cell: ({ row }) => (
      <span className="tabular-nums">
        {formatMoney(row.original.total, row.original.currency)}
      </span>
    ),
  },
  {
    accessorKey: "balance",
    header: ({ column }) => <SortableHeader column={column} title="Balance" />,
    meta: { label: "Balance" },
    cell: ({ row }) => (
      <div className="leading-tight">
        <p
          className={
            row.original.balance
              ? "font-medium tabular-nums"
              : "text-muted-foreground tabular-nums"
          }
        >
          {formatMoney(row.original.balance, row.original.currency)}
        </p>
        {row.original.nextDue && (
          <p className="text-xs whitespace-nowrap text-muted-foreground">
            next due{" "}
            {formatDate(row.original.nextDue, {
              day: "numeric",
              month: "short",
            })}
          </p>
        )}
      </div>
    ),
  },
  { accessorKey: "paid", header: "Paid" },
  {
    accessorKey: "status",
    header: "Status",
    filterFn: "equalsString",
    cell: ({ getValue }) => (
      <StatusBadge
        status={getValue<string>()}
        tone={invoiceTone[getValue<InvoiceStatusLabel>()]}
      />
    ),
  },
]

export function InvoicesTable({
  data,
  batches,
}: {
  data: InvoiceRow[]
  batches: string[]
}) {
  return (
    <DataTable
      columns={invoiceColumns}
      data={data}
      searchPlaceholder="Search invoice, student, batch…"
      exportFileName="invoices"
      columnVisibility={{ studentNo: false, course: false, paid: false }}
      filters={[
        {
          columnId: "status",
          title: "Statuses",
          options: Object.keys(invoiceTone),
        },
        { columnId: "batch", title: "Batches", options: batches },
      ]}
    />
  )
}

export type PaymentRow = {
  id: string
  receipt: string
  date: string
  invoiceId: string
  invoiceNumber: string
  studentId: string
  studentNo: string
  student: string
  amount: number
  currency: Currency
  method: PaymentMethod
  reference?: string
  recordedBy: string
  voided: boolean
}

const paymentColumns: ColumnDef<PaymentRow>[] = [
  {
    accessorKey: "receipt",
    header: ({ column }) => <SortableHeader column={column} title="Receipt" />,
    meta: { label: "Receipt" },
    cell: ({ row }) => (
      <Link
        href={`/admin/finance/payments/${row.original.id}`}
        className={linkClass}
      >
        {row.original.receipt}
        {row.original.voided && (
          <span className="ml-1.5 font-sans text-destructive">Void</span>
        )}
      </Link>
    ),
  },
  {
    accessorKey: "date",
    header: ({ column }) => <SortableHeader column={column} title="Date" />,
    meta: { label: "Date" },
    cell: ({ getValue }) => (
      <span className="whitespace-nowrap">
        {formatDate(getValue<string>())}
      </span>
    ),
  },
  {
    accessorKey: "student",
    header: "Student",
    cell: ({ row }) => (
      <PersonCell
        name={row.original.student}
        sub={row.original.studentNo}
        href={`/admin/students/${row.original.studentId}`}
      />
    ),
  },
  { accessorKey: "studentNo", header: "Student ID" },
  {
    accessorKey: "invoiceNumber",
    header: "Invoice",
    cell: ({ row }) => (
      <Link
        href={`/admin/finance/invoices/${row.original.invoiceId}`}
        className={linkClass}
      >
        {row.original.invoiceNumber}
      </Link>
    ),
  },
  {
    accessorKey: "method",
    header: "Method",
    filterFn: "equalsString",
    cell: ({ row }) => (
      <div className="leading-tight">
        <p>{row.original.method}</p>
        {row.original.reference && (
          <p className="font-mono text-xs text-muted-foreground">
            {row.original.reference}
          </p>
        )}
      </div>
    ),
  },
  { accessorKey: "reference", header: "Reference" },
  {
    accessorKey: "amount",
    header: ({ column }) => <SortableHeader column={column} title="Amount" />,
    meta: { label: "Amount" },
    cell: ({ row }) => (
      <span className="font-medium tabular-nums">
        {formatMoney(row.original.amount, row.original.currency)}
      </span>
    ),
  },
  { accessorKey: "currency", header: "Currency" },
  {
    accessorKey: "recordedBy",
    header: "Recorded by",
    filterFn: "equalsString",
    cell: ({ getValue }) => (
      <span className="text-muted-foreground">{getValue<string>()}</span>
    ),
  },
]

export function PaymentsTable({
  data,
  toolbar = true,
  pageSize,
}: {
  data: PaymentRow[]
  toolbar?: boolean
  pageSize?: number
}) {
  return (
    <DataTable
      columns={paymentColumns}
      data={data}
      toolbar={toolbar}
      pageSize={pageSize}
      searchPlaceholder="Search receipt, student, invoice, reference…"
      exportFileName="payments"
      columnVisibility={{ studentNo: false, reference: false, currency: false }}
      filters={[
        { columnId: "method", title: "Methods", options: paymentMethods },
        {
          columnId: "recordedBy",
          title: "Recorded by",
          options: [...new Set(data.map((p) => p.recordedBy))].sort(),
        },
      ]}
    />
  )
}
