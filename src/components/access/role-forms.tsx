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
import { DeleteButton } from "@/components/shared/delete-button"
import { useSaveDialog } from "@/components/shared/use-save-dialog"
import { customRoleBases, roles } from "@/lib/rbac"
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

function RoleDialog({ d, editing }: { d: SaveDialog; editing: boolean }) {
  return (
    <Dialog open={d.open} onOpenChange={d.setOpen}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit role" : "Add role"}</DialogTitle>
          <DialogDescription>
            {editing
              ? "Change the name or description. Set its access in the permission matrix."
              : "A new role starts with the permissions of the role you pick. Change any of them afterwards in the permission matrix."}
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
                  v && d.setValues({ ...d.values, base: v })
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

export function AddRoleButton() {
  const d = useSaveDialog(createRole, emptyRole, "Role added")
  return (
    <>
      <Button variant="outline" onClick={() => d.setOpen(true)}>
        <Plus /> Add role
      </Button>
      <RoleDialog d={d} editing={false} />
    </>
  )
}

/** Edit and Delete for a custom role's card. */
export function RoleActions({ role }: { role: RoleCard }) {
  const d = useSaveDialog(
    (v) => updateRole({ ...v, key: role.key }),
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
