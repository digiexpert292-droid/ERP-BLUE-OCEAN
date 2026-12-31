"use client"

import { Pencil, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { AccessLevelSelect } from "@/components/access/access-level"
import { DeleteButton } from "@/components/shared/delete-button"
import { useSaveDialog, type Values } from "@/components/shared/use-save-dialog"
import {
  customRoleBases,
  modules,
  roles,
  type AccessLevel,
  type ModuleKey,
} from "@/lib/rbac"
import {
  createRole,
  deleteRole,
  updateRole,
} from "@/server/modules/access/actions"
import type { RoleCard } from "@/server/modules/access/roles"

type SaveDialog = ReturnType<typeof useSaveDialog>

const baseItems = customRoleBases.map((key) => ({
  value: key,
  label: roles.find((r) => r.key === key)!.label,
}))

const emptyRole = { name: "", description: "", base: "" }

// The dialog keeps plain text values, so each module's level has its own key.
const levelKey = (m: ModuleKey) => `level.${m}`
const levelValues = (levels: Record<ModuleKey, AccessLevel>): Values =>
  Object.fromEntries(modules.map((m) => [levelKey(m.key), levels[m.key]]))
const toInput = (v: Values) => ({
  name: v.name,
  description: v.description,
  base: v.base,
  levels: Object.fromEntries(
    modules.flatMap((m) => {
      const level = v[levelKey(m.key)]
      return level ? [[m.key, level]] : []
    }),
  ),
})

function RoleDialog({
  d,
  editing,
  allRoles = [],
}: {
  d: SaveDialog
  editing: boolean
  /** Where a new role's starting access comes from. */
  allRoles?: RoleCard[]
}) {
  const setLevels = (level: AccessLevel) =>
    d.setValues({
      ...d.values,
      ...Object.fromEntries(modules.map((m) => [levelKey(m.key), level])),
    })
  return (
    <Dialog open={d.open} onOpenChange={d.setOpen}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit role" : "Add role"}</DialogTitle>
          <DialogDescription>
            {editing
              ? "Change the name, description or what the role can open."
              : "Pick a role to start from, then set the access for each module."}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <Field>
            <FieldLabel htmlFor="r-name">Role name</FieldLabel>
            <Input
              id="r-name"
              placeholder="e.g. Librarian"
              {...d.field("name")}
            />
            {d.error("name")}
          </Field>
          {!editing && (
            <Field>
              <FieldLabel htmlFor="r-base">Start from</FieldLabel>
              <Select
                value={d.values.base || null}
                items={baseItems}
                onValueChange={(v) =>
                  v &&
                  d.setValues({
                    ...d.values,
                    base: v,
                    ...levelValues(allRoles.find((r) => r.key === v)!.levels),
                  })
                }
              >
                <SelectTrigger id="r-base" className="w-full">
                  <SelectValue placeholder="Choose a role" />
                </SelectTrigger>
                <SelectContent>
                  {baseItems.map((b) => (
                    <SelectItem key={b.value} value={b.value}>
                      {b.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldDescription>
                People with the new role use the staff portal.
              </FieldDescription>
              {d.error("base")}
            </Field>
          )}
          <Field>
            <FieldLabel htmlFor="r-desc">What this role does</FieldLabel>
            <Textarea id="r-desc" rows={3} {...d.field("description")} />
            {d.error("description")}
          </Field>
          {d.values.base && (
            <section className="grid gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-medium">Module access</h3>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setLevels("none")}
                >
                  Clear all
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Full: add and change. View: only look. No access: hidden. To
                give only one or two modules, press Clear all first.
              </p>
              <ul className="divide-y rounded-xl border bg-card">
                {modules.map((m) => (
                  <li
                    key={m.key}
                    className="flex items-center justify-between gap-3 px-4 py-2"
                  >
                    <span className="text-sm">{m.label}</span>
                    <AccessLevelSelect
                      label={m.label}
                      value={
                        (d.values[levelKey(m.key)] as AccessLevel) ?? "none"
                      }
                      onChange={(v) =>
                        d.setValues({ ...d.values, [levelKey(m.key)]: v })
                      }
                    />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => d.setOpen(false)}>
            Cancel
          </Button>
          <Button disabled={d.saving} onClick={d.submit}>
            {d.saving ? "Saving…" : editing ? "Save changes" : "Add role"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function AddRoleButton({ allRoles }: { allRoles: RoleCard[] }) {
  const d = useSaveDialog(
    (v) => createRole(toInput(v)),
    emptyRole,
    "Role added",
  )
  return (
    <>
      <Button variant="outline" onClick={() => d.setOpen(true)}>
        <Plus /> Add role
      </Button>
      <RoleDialog d={d} editing={false} allRoles={allRoles} />
    </>
  )
}

/** Edit and Delete for a custom role's card. */
export function RoleActions({ role }: { role: RoleCard }) {
  const d = useSaveDialog(
    (v) => updateRole({ ...toInput(v), key: role.key }),
    emptyRole,
    "Role updated",
  )
  return (
    <div className="flex gap-2">
      <Button
        size="sm"
        variant="outline"
        onClick={() =>
          d.openWith({
            name: role.label,
            description: role.description,
            base: role.base,
            ...levelValues(role.levels),
          })
        }
      >
        <Pencil /> Edit
      </Button>
      <DeleteButton
        size="sm"
        what="role"
        name={role.label}
        remove={() => deleteRole({ key: role.key })}
      />
      <RoleDialog d={d} editing />
    </div>
  )
}
