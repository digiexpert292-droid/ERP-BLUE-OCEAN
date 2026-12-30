"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import type { ColumnDef } from "@tanstack/react-table"
import { Link2, Pencil, Plus, Send, Users } from "lucide-react"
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
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { InviteLinkDialog } from "@/components/access/invite-link-dialog"
import { DataTable } from "@/components/shared/data-table"
import { DeleteButton } from "@/components/shared/delete-button"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { PersonCell } from "@/components/shared/person-cell"
import { StatusBadge } from "@/components/shared/status-badge"
import { useSaveDialog } from "@/components/shared/use-save-dialog"
import { guardianRelations } from "@/lib/validators/people"
import {
  createGuardian,
  deleteGuardian,
  linkGuardian,
  setParentPortal,
  updateGuardian,
} from "@/server/modules/guardians/actions"
import type { InviteSent } from "@/server/modules/access/invites"
import type { GuardianRow } from "@/server/modules/guardians/guardians"

type StudentRef = { id: string; name: string; studentNo: string }
type Item = { value: string; label: string }

const relationItems: Item[] = guardianRelations.map((r) => ({
  value: r,
  label: r,
}))
const NO_STUDENT = "none"

function Choice({
  id,
  label,
  value,
  items,
  placeholder,
  onChange,
  error,
}: {
  id: string
  label: string
  value: string
  items: Item[]
  placeholder?: string
  onChange: (v: string) => void
  error?: React.ReactNode
}) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select
        value={value || null}
        items={items}
        onValueChange={(v) => v != null && onChange(v)}
      >
        <SelectTrigger id={id} className="w-full">
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {items.map((i) => (
            <SelectItem key={i.value} value={i.value}>
              {i.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {error}
    </Field>
  )
}

export function ParentsManager({
  guardians,
  students,
  canDelete,
}: {
  guardians: GuardianRow[]
  students: StudentRef[]
  canDelete: boolean
}) {
  const router = useRouter()
  const [busy, startBusy] = useTransition()
  const [linking, setLinking] = useState<GuardianRow | null>(null)
  const studentItems = students.map((s) => ({
    value: s.id,
    label: `${s.name} · ${s.studentNo}`,
  }))

  const add = useSaveDialog(
    ({ studentId, ...v }) =>
      createGuardian({
        ...v,
        studentId: studentId === NO_STUDENT ? "" : studentId,
      }),
    {
      name: "",
      phone: "",
      email: "",
      relation: "Father",
      studentId: NO_STUDENT,
    },
    "Parent added",
  )
  const link = useSaveDialog(
    (v) => linkGuardian({ ...v, guardianId: linking?.id ?? "" }),
    { studentId: "", relation: "Father" },
    "Student linked",
  )

  const edit = useSaveDialog(
    updateGuardian,
    { id: "", name: "", phone: "", email: "" },
    "Parent updated",
  )

  const [invite, setInvite] = useState<InviteSent | null>(null)
  const togglePortal = (g: GuardianRow, on: boolean) =>
    startBusy(async () => {
      const result = await setParentPortal({ guardianId: g.id, on })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      if (result.data.invite) setInvite(result.data.invite)
      else
        toast.success(`Parent login turned ${on ? "on" : "off"} for ${g.name}`)
      router.refresh()
    })

  const columns: ColumnDef<GuardianRow>[] = [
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
        <span className="text-muted-foreground">
          {getValue<string>() || "—"}
        </span>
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
            disabled={busy}
            onCheckedChange={(on) => togglePortal(row.original, on)}
            aria-label={`Parent login for ${row.original.name}`}
          />
          <StatusBadge
            status={
              row.original.invited
                ? "Invited"
                : row.original.portalAccess
                  ? "View only"
                  : "Off"
            }
            tone={
              row.original.invited
                ? "warning"
                : row.original.portalAccess
                  ? "success"
                  : "neutral"
            }
          />
          {row.original.invited && (
            <Button
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => togglePortal(row.original, true)}
            >
              <Send /> Invite link
            </Button>
          )}
        </div>
      ),
    },
    {
      id: "actions",
      header: "",
      cell: ({ row }) => (
        <div className="flex justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              edit.openWith({
                id: row.original.id,
                name: row.original.name,
                phone: row.original.phone,
                email: row.original.email,
              })
            }
          >
            <Pencil /> Edit
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setLinking(row.original)
              link.setValues({ studentId: "", relation: "Father" })
              link.setOpen(true)
            }}
          >
            <Link2 /> Link student
          </Button>
          {canDelete && (
            <DeleteButton
              what="parent"
              name={row.original.name}
              size="icon"
              remove={() => deleteGuardian({ id: row.original.id })}
            />
          )}
        </div>
      ),
    },
  ]

  const linked = new Set(linking?.children.map((c) => c.id))
  const linkItems = studentItems.filter((s) => !linked.has(s.value))

  return (
    <>
      <PageHeader
        title="Parents"
        description="Guardians receive alerts and, if allowed, view-only access to their child's records."
        actions={
          <Button onClick={() => add.setOpen(true)}>
            <Plus /> Add parent
          </Button>
        }
      />
      {guardians.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No parents yet"
          description="Parents are added with a student or from here, then linked to their children."
        />
      ) : (
        <Card className="gap-0 py-0">
          <CardContent className="p-4">
            <DataTable
              columns={columns}
              data={guardians}
              searchPlaceholder="Search parent or student…"
              exportFileName="parents"
            />
          </CardContent>
        </Card>
      )}

      <InviteLinkDialog invite={invite} onClose={() => setInvite(null)} />

      <Dialog open={add.open} onOpenChange={add.setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add parent</DialogTitle>
            <DialogDescription>
              A parent or guardian. Their email is used for the parent login.
            </DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="g-name">Name</FieldLabel>
            <Input id="g-name" {...add.field("name")} />
            {add.error("name")}
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="g-phone">Phone</FieldLabel>
              <Input
                id="g-phone"
                placeholder="+92 300 1234567"
                {...add.field("phone")}
              />
              {add.error("phone")}
            </Field>
            <Field>
              <FieldLabel htmlFor="g-email">Email</FieldLabel>
              <Input id="g-email" type="email" {...add.field("email")} />
              {add.error("email")}
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
            <Choice
              id="g-student"
              label="Child"
              value={add.values.studentId ?? NO_STUDENT}
              items={[
                { value: NO_STUDENT, label: "Link later" },
                ...studentItems,
              ]}
              onChange={(studentId) =>
                add.setValues({ ...add.values, studentId })
              }
              error={add.error("studentId")}
            />
            <Choice
              id="g-relation"
              label="Relation"
              value={add.values.relation ?? "Father"}
              items={relationItems}
              onChange={(relation) =>
                add.setValues({ ...add.values, relation })
              }
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => add.setOpen(false)}>
              Cancel
            </Button>
            <Button disabled={add.saving} onClick={add.submit}>
              {add.saving ? "Saving…" : "Add parent"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={link.open} onOpenChange={link.setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Link a student</DialogTitle>
            <DialogDescription>
              {linking?.name} will get this student&apos;s alerts
              {linking?.portalAccess
                ? " and see their records in the parent login."
                : "."}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
            <Choice
              id="link-student"
              label="Student"
              value={link.values.studentId ?? ""}
              items={linkItems}
              placeholder="Select a student"
              onChange={(studentId) =>
                link.setValues({ ...link.values, studentId })
              }
              error={link.error("studentId")}
            />
            <Choice
              id="link-relation"
              label="Relation"
              value={link.values.relation ?? "Father"}
              items={relationItems}
              onChange={(relation) =>
                link.setValues({ ...link.values, relation })
              }
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => link.setOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!link.values.studentId || link.saving}
              onClick={link.submit}
            >
              {link.saving ? "Saving…" : "Link student"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={edit.open} onOpenChange={edit.setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit parent</DialogTitle>
            <DialogDescription>
              Their linked students stay as they are.
            </DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="e-name">Name</FieldLabel>
            <Input id="e-name" {...edit.field("name")} />
            {edit.error("name")}
          </Field>
          <Field>
            <FieldLabel htmlFor="e-phone">Phone</FieldLabel>
            <Input
              id="e-phone"
              inputMode="tel"
              placeholder="+92 300 1234567"
              {...edit.field("phone")}
            />
            {edit.error("phone")}
          </Field>
          <Field>
            <FieldLabel htmlFor="e-email">Email</FieldLabel>
            <Input id="e-email" type="email" {...edit.field("email")} />
            {edit.error("email")}
          </Field>
          <DialogFooter>
            <Button variant="outline" onClick={() => edit.setOpen(false)}>
              Cancel
            </Button>
            <Button disabled={edit.saving} onClick={edit.submit}>
              {edit.saving ? "Saving…" : "Save changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
