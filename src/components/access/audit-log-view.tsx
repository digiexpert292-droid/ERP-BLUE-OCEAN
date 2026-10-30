"use client"

import type { ColumnDef } from "@tanstack/react-table"
import { Card, CardContent } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { DataTable } from "@/components/shared/data-table"
import { PageHeader } from "@/components/shared/page-header"
import { StatusBadge, type StatusTone } from "@/components/shared/status-badge"
import {
  auditLog,
  loginHistory,
  type AuditEntry,
  type LoginEntry,
} from "@/lib/mock/users"
import { modules } from "@/lib/rbac"

const actionTones: Record<AuditEntry["action"], StatusTone> = {
  Created: "success",
  Updated: "info",
  Deleted: "danger",
  Approved: "success",
  Published: "info",
  "Permission changed": "warning",
}

const muted = (v: string) => (
  <span className="whitespace-nowrap text-muted-foreground">{v}</span>
)

const auditColumns: ColumnDef<AuditEntry>[] = [
  {
    accessorKey: "time",
    header: "When",
    cell: ({ getValue }) => muted(getValue<string>()),
  },
  {
    accessorKey: "user",
    header: "Who",
    cell: ({ getValue }) => (
      <span className="font-medium">{getValue<string>()}</span>
    ),
  },
  {
    accessorKey: "action",
    header: "Action",
    filterFn: "equalsString",
    cell: ({ getValue }) => {
      const a = getValue<AuditEntry["action"]>()
      return <StatusBadge status={a} tone={actionTones[a]} />
    },
  },
  { accessorKey: "module", header: "Module", filterFn: "equalsString" },
  {
    accessorKey: "detail",
    header: "Change",
    cell: ({ row }) => (
      <div className="max-w-sm">
        <p className="font-medium">{row.original.record}</p>
        <p className="text-xs whitespace-normal text-muted-foreground">
          {row.original.detail}
        </p>
      </div>
    ),
  },
  {
    accessorKey: "ip",
    header: "IP",
    cell: ({ getValue }) => (
      <span className="font-mono text-xs text-muted-foreground">
        {getValue<string>()}
      </span>
    ),
  },
]

const loginColumns: ColumnDef<LoginEntry>[] = [
  {
    accessorKey: "time",
    header: "When",
    cell: ({ getValue }) => muted(getValue<string>()),
  },
  {
    accessorKey: "user",
    header: "User",
    cell: ({ getValue }) => (
      <span className="font-medium">{getValue<string>()}</span>
    ),
  },
  { accessorKey: "role", header: "Role" },
  { accessorKey: "method", header: "Method", filterFn: "equalsString" },
  {
    accessorKey: "device",
    header: "Device",
    cell: ({ getValue }) => muted(getValue<string>()),
  },
  {
    accessorKey: "location",
    header: "Location",
    cell: ({ getValue }) => muted(getValue<string>()),
  },
  {
    accessorKey: "result",
    header: "Result",
    filterFn: "equalsString",
    cell: ({ getValue }) => {
      const r = getValue<LoginEntry["result"]>()
      return (
        <StatusBadge
          status={r}
          tone={
            r === "Success" ? "success" : r === "Failed" ? "warning" : "danger"
          }
        />
      )
    },
  },
]

export function AuditLogView() {
  return (
    <>
      <PageHeader
        title="Audit log & logins"
        description="Every important change — marks, attendance edits, payments and permissions — and every sign-in."
      />
      <Tabs defaultValue="audit">
        <TabsList className="mb-4">
          <TabsTrigger value="audit">Audit log</TabsTrigger>
          <TabsTrigger value="logins">Login history</TabsTrigger>
        </TabsList>
        <TabsContent value="audit">
          <Card className="gap-0 py-0">
            <CardContent className="p-4">
              <DataTable
                columns={auditColumns}
                data={auditLog}
                searchPlaceholder="Search person, record, change…"
                filters={[
                  {
                    columnId: "action",
                    title: "Actions",
                    options: Object.keys(actionTones),
                  },
                  {
                    columnId: "module",
                    title: "Modules",
                    options: modules.map((m) => m.label),
                  },
                ]}
                exportFileName="audit-log"
              />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="logins">
          <Card className="gap-0 py-0">
            <CardContent className="p-4">
              <DataTable
                columns={loginColumns}
                data={loginHistory}
                searchPlaceholder="Search user, device, location…"
                filters={[
                  {
                    columnId: "result",
                    title: "Results",
                    options: ["Success", "Failed", "Locked"],
                  },
                  {
                    columnId: "method",
                    title: "Methods",
                    options: ["Password", "Password + 2FA"],
                  },
                ]}
                exportFileName="login-history"
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </>
  )
}
