"use client"

import { useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import type { ColumnDef } from "@tanstack/react-table"
import {
  KeyRound,
  Mail,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  UserCheck,
  Users,
} from "lucide-react"
import { toast } from "sonner"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Switch } from "@/components/ui/switch"
import { DataTable, SortableHeader } from "@/components/shared/data-table"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { StatusBadge } from "@/components/shared/status-badge"
import {
  AccessLevelSelect,
  TrainerSwitchList,
} from "@/components/access/access-level"
import { InviteLinkDialog } from "@/components/access/invite-link-dialog"
import { AddUserButton } from "@/components/access/add-user-dialog"
import { initials } from "@/lib/format"
import { modules, type AccessLevel, type ModuleKey } from "@/lib/rbac"
import { saveMemberAccess, sendInvite } from "@/server/modules/access/actions"
import type { InviteSent } from "@/server/modules/access/invites"
import type { MemberRow } from "@/server/modules/access/members"
import type { RoleCard } from "@/server/modules/access/roles"

type Row = MemberRow

/** Roles that come with a trainer, student or parent record. */
const recordRoles = ["trainer", "student", "parent"]

export function UserAccessManager({
  members,
  roles,
  canEdit,
}: {
  members: MemberRow[]
  roles: RoleCard[]
  canEdit: boolean
}) {
  const people = members
  // The id stays set while the sheet animates closed, so its content does not vanish.
  const [editingId, setEditingId] = useState<string | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const editing = people.find((u) => u.id === editingId) ?? null
  const [invite, setInvite] = useState<InviteSent | null>(null)
  const [inviting, startInviting] = useTransition()

  const invitePerson = (userId: string) =>
    startInviting(async () => {
      const result = await sendInvite({ userId })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      setInvite(result.data)
    })

  const rows: Row[] = people

  const columns: ColumnDef<Row>[] = useMemo(
    () => [
      {
        accessorKey: "name",
        header: ({ column }) => (
          <SortableHeader column={column} title="Person" />
        ),
        cell: ({ row }) => (
          <div className="flex items-center gap-3">
            <Avatar className="size-8">
              <AvatarFallback className="bg-wave-100 text-xs font-semibold text-navy-700 dark:bg-wave-400/15 dark:text-wave-400">
                {initials(row.original.name)}
              </AvatarFallback>
            </Avatar>
            <div className="leading-tight">
              <p className="font-medium">{row.original.name}</p>
              <p className="text-xs text-muted-foreground">
                {row.original.email}
              </p>
            </div>
          </div>
        ),
      },
      { accessorKey: "roleLabel", header: "Role", filterFn: "equalsString" },
      {
        accessorKey: "status",
        header: "Status",
        filterFn: "equalsString",
        cell: ({ getValue }) => (
          <StatusBadge
            status={getValue<string>()}
            tone={getValue<string>() === "Invited" ? "info" : undefined}
          />
        ),
      },
      {
        accessorKey: "twoFactor",
        header: "2-step",
        cell: ({ getValue }) =>
          getValue<boolean>() ? (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-success">
              <ShieldCheck className="size-3.5" /> On
            </span>
          ) : (
            <span className="text-xs text-muted-foreground">Off</span>
          ),
      },
      {
        accessorKey: "overrideCount",
        header: "Custom access",
        cell: ({ getValue }) =>
          getValue<number>() > 0 ? (
            <span className="rounded-full bg-warning/10 px-2 py-0.5 text-xs font-medium text-warning">
              {getValue<number>()} change{getValue<number>() > 1 ? "s" : ""}
            </span>
          ) : (
            <span className="text-xs text-muted-foreground">Role default</span>
          ),
      },
      {
        accessorKey: "lastLogin",
        header: "Last sign-in",
        cell: ({ getValue }) => (
          <span className="text-muted-foreground">{getValue<string>()}</span>
        ),
      },
      {
        id: "actions",
        header: "",
        cell: ({ row }) => (
          <div className="flex justify-end gap-2">
            {row.original.status === "Invited" && (
              <Button
                size="sm"
                variant="outline"
                disabled={inviting}
                onClick={() => invitePerson(row.original.id)}
              >
                <Send /> Send invite
              </Button>
            )}
            <Button
              size="sm"
              variant="outline"
              disabled={!row.original.editable}
              title={
                row.original.editable
                  ? undefined
                  : row.original.role === "super_admin"
                    ? "The super admin's access can't be changed here"
                    : "You can't change your own access"
              }
              onClick={() => {
                setEditingId(row.original.id)
                setSheetOpen(true)
              }}
            >
              <SlidersHorizontal /> Manage
            </Button>
          </div>
        ),
      },
    ],
    [inviting],
  )

  const staff = people.filter(
    (u) => !["student", "parent"].includes(u.role),
  ).length

  return (
    <>
      <PageHeader
        title="User access"
        description="Give each person exactly the access they need. Changes here override their role."
        actions={
          canEdit && (
            <AddUserButton
              roles={roles.filter(
                (r) => r.key !== "super_admin" && !recordRoles.includes(r.key),
              )}
              onInvite={setInvite}
            />
          )
        }
      />

      <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Accounts" value={String(people.length)} icon={Users} />
        <StatCard
          label="Staff & trainers"
          value={String(staff)}
          icon={UserCheck}
          tone="ocean"
        />
        <StatCard
          label="Pending invites"
          value={String(people.filter((u) => u.status === "Invited").length)}
          icon={Mail}
          tone="warning"
        />
        <StatCard
          label="Custom access"
          value={String(rows.filter((r) => r.overrideCount > 0).length)}
          icon={KeyRound}
          tone="success"
          hint="people with overrides"
        />
      </div>

      <Card className="gap-0 py-0">
        <CardContent className="p-4">
          <DataTable
            columns={columns}
            data={rows}
            searchPlaceholder="Search name or email…"
            filters={[
              {
                columnId: "roleLabel",
                title: "Roles",
                options: roles.map((r) => r.label),
              },
              {
                columnId: "status",
                title: "Statuses",
                options: ["Active", "Invited", "Deactivated"],
              },
            ]}
            exportFileName="user-access"
          />
        </CardContent>
      </Card>

      <InviteLinkDialog invite={invite} onClose={() => setInvite(null)} />

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent className="w-full gap-0 sm:max-w-xl">
          {editing && (
            <AccessEditor
              key={editing.id}
              user={editing}
              roles={roles}
              onCancel={() => setSheetOpen(false)}
              onSaved={() => setSheetOpen(false)}
            />
          )}
        </SheetContent>
      </Sheet>
    </>
  )
}

function AccessEditor({
  user,
  roles,
  onSaved,
  onCancel,
}: {
  user: MemberRow
  roles: RoleCard[]
  onSaved: () => void
  onCancel: () => void
}) {
  const router = useRouter()
  const [draft, setDraft] = useState<MemberRow>(user)
  const [saving, startSaving] = useTransition()
  const switches = draft.switches
  const roleFixed = user.linkedTo === "trainer" || user.linkedTo === "parent"
  // A record's login keeps its role; other logins get any office role.
  const roleItems = roles
    .filter((r) =>
      roleFixed
        ? r.key === user.role
        : r.key !== "super_admin" && !recordRoles.includes(r.key),
    )
    .map((r) => ({ value: r.key, label: r.label }))
  const role = roles.find((r) => r.key === draft.role)

  const save = () =>
    startSaving(async () => {
      const result = await saveMemberAccess({
        userId: draft.id,
        role: draft.role,
        active: draft.status !== "Deactivated",
        overrides: draft.overrides,
        switches: draft.switches,
      })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      toast.success(`Access updated for ${draft.name}`)
      onSaved()
      router.refresh()
    })

  function setOverride(module: ModuleKey, value: AccessLevel | "default") {
    setDraft((d) => {
      const overrides = { ...d.overrides }
      if (value === "default") delete overrides[module]
      else overrides[module] = value
      return { ...d, overrides }
    })
  }

  return (
    <>
      <SheetHeader className="border-b">
        <SheetTitle>{user.name}</SheetTitle>
        <SheetDescription>
          {user.email}
          {user.phone && ` · ${user.phone}`}
        </SheetDescription>
      </SheetHeader>

      <div className="grid flex-1 gap-6 overflow-y-auto p-4">
        <section className="grid gap-3">
          <h3 className="text-sm font-semibold">Account</h3>
          <div className="grid gap-3 rounded-xl border bg-card p-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium">Role</p>
                <p className="text-xs text-muted-foreground">
                  {roleFixed
                    ? `This login belongs to a ${user.linkedTo}; its role stays.`
                    : "Sets the default permissions."}
                </p>
              </div>
              <Select
                value={draft.role}
                items={roleItems}
                disabled={roleFixed}
                onValueChange={(v) =>
                  v && setDraft((d) => ({ ...d, role: v, overrides: {} }))
                }
              >
                <SelectTrigger aria-label="Role" className="min-w-44">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {roleItems.map((r) => (
                    <SelectItem key={r.value} value={r.value}>
                      {r.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <ToggleRow
              id="active"
              label="Account active"
              hint="Deactivated people cannot sign in."
              checked={draft.status !== "Deactivated"}
              onChange={(on) =>
                setDraft((d) => ({
                  ...d,
                  status: on
                    ? d.lastLogin === "Never"
                      ? "Invited"
                      : "Active"
                    : "Deactivated",
                }))
              }
            />
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium">Two-step sign-in</p>
                <p className="text-xs text-muted-foreground">
                  Each person turns it on from their own profile.
                </p>
              </div>
              <StatusBadge
                status={draft.twoFactor ? "On" : "Off"}
                tone={draft.twoFactor ? "success" : "neutral"}
              />
            </div>
          </div>
        </section>

        {draft.role === "trainer" && (
          <section className="grid gap-3">
            <div>
              <h3 className="text-sm font-semibold">Trainer permissions</h3>
              <p className="text-xs text-muted-foreground">
                Applies only to:{" "}
                {draft.batches.join(", ") || "no batches assigned yet"}
              </p>
            </div>
            <TrainerSwitchList
              values={switches}
              onChange={(key, value) =>
                setDraft((d) => ({
                  ...d,
                  switches: { ...d.switches, [key]: value },
                }))
              }
            />
          </section>
        )}

        <section className="grid gap-3">
          <div>
            <h3 className="text-sm font-semibold">Module access</h3>
            <p className="text-xs text-muted-foreground">
              Leave on “Default” to follow the {role?.label ?? "chosen"} role.
            </p>
          </div>
          <ul className="divide-y rounded-xl border bg-card">
            {modules.map((m) => (
              <li
                key={m.key}
                className="flex items-center justify-between gap-3 px-4 py-2"
              >
                <span className="text-sm">{m.label}</span>
                <AccessLevelSelect
                  label={m.label}
                  roleDefault={role?.levels[m.key] ?? "none"}
                  value={draft.overrides?.[m.key] ?? "default"}
                  onChange={(v) => setOverride(m.key, v)}
                />
              </li>
            ))}
          </ul>
        </section>
      </div>

      <SheetFooter className="flex-row justify-end border-t">
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button onClick={save} disabled={saving}>
          {saving ? "Saving…" : "Save access"}
        </Button>
      </SheetFooter>
    </>
  )
}

function ToggleRow({
  id,
  label,
  hint,
  checked,
  onChange,
}: {
  id: string
  label: string
  hint: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  )
}
