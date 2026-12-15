"use client"

import { UserPlus } from "lucide-react"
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
import { useSaveDialog } from "@/components/shared/use-save-dialog"
import { createMember } from "@/server/modules/access/actions"
import type { InviteSent } from "@/server/modules/access/invites"
import type { RoleCard } from "@/server/modules/access/roles"

const emptyUser = { name: "", email: "", phone: "", role: "" }

/**
 * Adds an office login (e.g. an accountant) with a role, then shows the
 * invite link so the person can set a password.
 */
export function AddUserButton({
  roles,
  onInvite,
}: {
  /** Office roles that may be given (no Super Admin, trainer, student or parent). */
  roles: RoleCard[]
  onInvite: (invite: InviteSent) => void
}) {
  const d = useSaveDialog(
    async (values) => {
      const result = await createMember(values)
      if (result.ok) onInvite(result.data)
      return result
    },
    emptyUser,
    "User added",
  )
  const items = roles.map((r) => ({ value: r.key, label: r.label }))
  return (
    <>
      <Button onClick={() => d.setOpen(true)}>
        <UserPlus /> Add user
      </Button>
      <Dialog open={d.open} onOpenChange={d.setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add user</DialogTitle>
            <DialogDescription>
              An office login with a role. Trainers, students and parents are
              added from their own pages.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <Field>
              <FieldLabel htmlFor="u-name">Full name</FieldLabel>
              <Input id="u-name" {...d.field("name")} />
              {d.error("name")}
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="u-email">Email</FieldLabel>
                <Input id="u-email" type="email" {...d.field("email")} />
                {d.error("email")}
              </Field>
              <Field>
                <FieldLabel htmlFor="u-phone">Phone</FieldLabel>
                <Input
                  id="u-phone"
                  inputMode="tel"
                  placeholder="+92 300 1234567"
                  {...d.field("phone")}
                />
                {d.error("phone")}
              </Field>
            </div>
            <Field>
              <FieldLabel htmlFor="u-role">Role</FieldLabel>
              <Select
                value={d.values.role || null}
                items={items}
                onValueChange={(v) =>
                  v && d.setValues({ ...d.values, role: v })
                }
              >
                <SelectTrigger id="u-role" className="w-full">
                  <SelectValue placeholder="Choose a role" />
                </SelectTrigger>
                <SelectContent>
                  {items.map((r) => (
                    <SelectItem key={r.value} value={r.value}>
                      {r.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldDescription>
                Fine-tune single modules afterwards with Manage.
              </FieldDescription>
              {d.error("role")}
            </Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => d.setOpen(false)}>
              Cancel
            </Button>
            <Button disabled={d.saving} onClick={d.submit}>
              {d.saving ? "Adding…" : "Add user"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
