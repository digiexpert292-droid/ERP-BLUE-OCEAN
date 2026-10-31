"use client"

import { useState } from "react"
import { toast } from "sonner"
import { UserPlus } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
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
import { platformRoles, type PlatformRole } from "@/lib/rbac"

/** Invites someone to the product team with one platform role. */
export function InviteMemberDialog() {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [role, setRole] = useState<PlatformRole>("platform_support")
  const items = platformRoles.map((r) => ({ value: r.key, label: r.label }))
  const valid =
    name.trim().length >= 3 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <UserPlus /> Invite member
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Invite to the product team</DialogTitle>
          <DialogDescription>
            They set a password and must turn on two-step sign-in.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <Field>
            <FieldLabel htmlFor="tm-name">Name</FieldLabel>
            <Input
              id="tm-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="tm-email">Email</FieldLabel>
            <Input
              id="tm-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="tm-role">Role</FieldLabel>
            <Select
              value={role}
              items={items}
              onValueChange={(v) => v && setRole(v as PlatformRole)}
            >
              <SelectTrigger id="tm-role" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {items.map((i) => (
                  <SelectItem key={i.value} value={i.value}>
                    {i.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldDescription>
              {platformRoles.find((r) => r.key === role)?.description}
            </FieldDescription>
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            disabled={!valid}
            onClick={() => {
              toast.success(`Invite sent to ${email}`, {
                description: `${platformRoles.find((r) => r.key === role)?.label}. (Demo)`,
              })
              setOpen(false)
              setName("")
              setEmail("")
            }}
          >
            Send invite
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
