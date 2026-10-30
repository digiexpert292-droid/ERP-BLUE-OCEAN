"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import type { ColumnDef } from "@tanstack/react-table"
import { Link2, Plus } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldLabel } from "@/components/ui/field"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { DataTable } from "@/components/shared/data-table"
import { PageHeader } from "@/components/shared/page-header"
import { PersonCell } from "@/components/shared/person-cell"
import { StatusBadge } from "@/components/shared/status-badge"
import type { Guardian } from "@/lib/mock/people"

type StudentRef = { id: string; name: string }
type Row = Guardian & { children: StudentRef[] }

export function ParentsManager({
  guardians,
  students,
}: {
  guardians: Guardian[]
  students: StudentRef[]
}) {
  const [list, setList] = useState(guardians)
  const [linking, setLinking] = useState<Guardian | null>(null)
  const [open, setOpen] = useState(false)
  const [studentId, setStudentId] = useState<string | null>(null)
  const nameOf = useMemo(
    () => new Map(students.map((s) => [s.id, s.name])),
    [students],
  )

  const rows: Row[] = list.map((g) => ({
    ...g,
    children: g.studentIds.map((id) => ({ id, name: nameOf.get(id) ?? id })),
  }))

  function togglePortal(id: string, on: boolean) {
    setList((l) => l.map((g) => (g.id === id ? { ...g, portalAccess: on } : g)))
    toast.success(
      on ? "Parent portal access given" : "Parent portal access removed",
    )
  }

  const columns: ColumnDef<Row>[] = [
    {
      accessorKey: "name",
      header: "Parent / guardian",
      cell: ({ row }) => (
        <PersonCell name={row.original.name} sub={row.original.relation} />
      ),
    },
    { accessorKey: "phone", header: "Phone" },
    {
      accessorKey: "email",
      header: "Email",
      cell: ({ getValue }) => (
        <span className="text-muted-foreground">{getValue<string>()}</span>
      ),
    },
    {
      id: "children",
      header: "Linked students",
      accessorFn: (r) => r.children.map((c) => c.name).join(", "),
      cell: ({ row }) => (
        <div className="flex flex-wrap gap-1">
          {row.original.children.map((c) => (
            <Link
              key={c.id}
              href={`/admin/students/${c.id}`}
              className="rounded-full bg-wave-100 px-2 py-0.5 text-xs font-medium text-navy-700 hover:underline dark:bg-wave-400/15 dark:text-wave-400"
            >
              {c.name}
            </Link>
          ))}
        </div>
      ),
    },
    {
      accessorKey: "portalAccess",
      header: "Parent login",
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
          <Switch
            checked={row.original.portalAccess}
            onCheckedChange={(on) => togglePortal(row.original.id, on)}
            aria-label={`Parent login for ${row.original.name}`}
          />
          <StatusBadge
            status={row.original.portalAccess ? "View only" : "Off"}
            tone={row.original.portalAccess ? "success" : "neutral"}
          />
        </div>
      ),
    },
    {
      id: "actions",
      header: "",
      cell: ({ row }) => (
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setLinking(row.original)
            setStudentId(null)
            setOpen(true)
          }}
        >
          <Link2 /> Link student
        </Button>
      ),
    },
  ]

  const available = students.filter((s) => !linking?.studentIds.includes(s.id))
  const items = available.map((s) => ({
    value: s.id,
    label: `${s.name} · ${s.id}`,
  }))

  return (
    <>
      <PageHeader
        title="Parents"
        description="Guardians receive alerts and, if allowed, view-only access to their child's records."
        actions={
          <Button>
            <Plus /> Add parent
          </Button>
        }
      />
      <Card className="gap-0 py-0">
        <CardContent className="p-4">
          <DataTable
            columns={columns}
            data={rows}
            searchPlaceholder="Search parent or student…"
            exportFileName="parents"
          />
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Link a student</DialogTitle>
            <DialogDescription>
              {linking?.name} will see this student&apos;s attendance, results
              and fees (view only).
            </DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="link-student">Student</FieldLabel>
            <Select
              value={studentId}
              items={items}
              onValueChange={(v) => setStudentId(v)}
            >
              <SelectTrigger id="link-student" className="w-full">
                <SelectValue placeholder="Select a student" />
              </SelectTrigger>
              <SelectContent>
                {items.map((i) => (
                  <SelectItem key={i.value} value={i.value}>
                    {i.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!studentId}
              onClick={() => {
                setList((l) =>
                  l.map((g) =>
                    g.id === linking!.id
                      ? { ...g, studentIds: [...g.studentIds, studentId!] }
                      : g,
                  ),
                )
                setOpen(false)
                toast.success(
                  `Linked ${nameOf.get(studentId!)} to ${linking!.name}`,
                )
              }}
            >
              Link student
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
