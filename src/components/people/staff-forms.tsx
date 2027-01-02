"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import {
  useForm,
  useWatch,
  type Control,
  type FieldValues,
  type Path,
} from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { KeyRound, Loader2, Pencil, Plus } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { SelectField, TextField } from "@/components/forms/form-fields"
import { InviteLinkDialog } from "@/components/access/invite-link-dialog"
import { ChoiceField } from "@/components/shared/choice-field"
import { campusToday } from "@/lib/time"
import {
  staffDepartments,
  staffSchema,
  staffUpdateSchema,
  type StaffFormValues,
  type StaffUpdateValues,
} from "@/lib/validators/people"
import type { ActionResult } from "@/server/actions/define-action"
import { sendInvite } from "@/server/modules/access/actions"
import type { InviteSent } from "@/server/modules/access/invites"
import {
  createStaff,
  giveStaffLogin,
  updateStaff,
} from "@/server/modules/staff/actions"

const options = (values: readonly string[]) =>
  values.map((v) => ({ value: v, label: v }))

const NO_LOGIN = "none"
type RoleChoice = { value: string; label: string }

/** Fields shared by Add and Edit. */
function StaffFields<T extends FieldValues>({
  control,
  hasContract,
}: {
  control: Control<T>
  /** Pay and its end date are on the contract, so not asked here. */
  hasContract?: boolean
}) {
  const name = (n: string) => n as Path<T>
  return (
    <>
      <TextField
        control={control}
        name={name("name")}
        label="Full name"
        required
      />
      <TextField
        control={control}
        name={name("designation")}
        label="Designation"
        required
      />
      <SelectField
        control={control}
        name={name("department")}
        label="Department"
        required
        options={options(staffDepartments)}
      />
      <TextField
        control={control}
        name={name("email")}
        label="Email"
        type="email"
        required
      />
      <TextField
        control={control}
        name={name("phone")}
        label="Phone"
        placeholder="+92 300 1234567"
        required
      />
      {!hasContract && (
        <TextField
          control={control}
          name={name("salary")}
          label="Monthly salary (PKR)"
          inputMode="numeric"
          required
        />
      )}
      <TextField
        control={control}
        name={name("joined")}
        label="Joined on"
        type="date"
        required
      />
      {hasContract ? (
        <p className="text-sm text-muted-foreground sm:col-span-2">
          Salary and contract dates come from the contract. Change them under HR
          › Contracts.
        </p>
      ) : (
        <TextField
          control={control}
          name={name("contractEnd")}
          label="Contract ends"
          type="date"
          description="Leave empty for a permanent contract."
        />
      )}
    </>
  )
}

/** Opens a dialog form, saves it, shows field errors, refreshes the page. */
function useStaffDialog<T extends FieldValues>(
  form: ReturnType<typeof useForm<T>>,
  save: (values: T) => Promise<ActionResult<unknown>>,
  done: string,
) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const submit = form.handleSubmit(async (values) => {
    const result = await save(values)
    if (!result.ok) {
      for (const [field, messages] of Object.entries(result.fieldErrors ?? {}))
        form.setError(field as Path<T>, { message: messages[0] })
      toast.error(result.error)
      return
    }
    toast.success(done)
    setOpen(false)
    router.refresh()
  })
  return { open, setOpen, submit }
}

export function AddStaffButton({
  loginRoles,
}: {
  /** Roles the viewer may give; empty when they may not give a login. */
  loginRoles: RoleChoice[]
}) {
  const empty: StaffFormValues = {
    name: "",
    designation: "",
    department: "Front desk",
    email: "",
    phone: "",
    joined: campusToday(),
    contractEnd: "",
    salary: "",
    loginRole: "",
  }
  const form = useForm<StaffFormValues>({
    resolver: zodResolver(staffSchema),
    defaultValues: empty,
  })
  const [link, setLink] = useState<InviteSent | null>(null)
  // A new login gets its invite link at once, to share while email is off.
  const d = useStaffDialog(
    form,
    async (values: StaffFormValues) => {
      const result = await createStaff(values)
      if (result.ok && result.data.inviteUserId) {
        const sent = await sendInvite({ userId: result.data.inviteUserId })
        if (sent.ok) setLink(sent.data)
        else toast.error(`${sent.error} Send the invite from User access.`)
      }
      return result
    },
    "Staff member added",
  )

  return (
    <>
      <Button
        onClick={() => {
          form.reset(empty)
          d.setOpen(true)
        }}
      >
        <Plus /> Add staff member
      </Button>
      <Dialog open={d.open} onOpenChange={d.setOpen}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Add staff member</DialogTitle>
            <DialogDescription>
              Choose a login role to invite them to the portal, or leave them
              without a login (e.g. a guard). Either way they are on HR and
              payroll.
            </DialogDescription>
          </DialogHeader>
          <form
            id="add-staff"
            onSubmit={d.submit}
            noValidate
            className="grid gap-4 sm:grid-cols-2"
          >
            <StaffFields control={form.control} />
            {loginRoles.length > 0 && (
              <SelectField
                control={form.control}
                name="loginRole"
                label="Login"
                options={[
                  { value: NO_LOGIN, label: "No login" },
                  ...loginRoles,
                ]}
                placeholder="No login"
                className="sm:col-span-2"
                description="They get an invite link to set a password; they see what the role allows."
                // "No login" clears the role, which shows the placeholder again.
                onValueChange={(v) =>
                  v === NO_LOGIN && form.setValue("loginRole", "")
                }
              />
            )}
          </form>
          <DialogFooter>
            <Button variant="outline" onClick={() => d.setOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="add-staff"
              disabled={form.formState.isSubmitting}
            >
              {form.formState.isSubmitting && (
                <Loader2 className="animate-spin" />
              )}
              Add staff member
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <InviteLinkDialog invite={link} onClose={() => setLink(null)} />
    </>
  )
}

/** Last working day, shown while the status is Inactive. */
export function LeftOnField<T extends FieldValues>({
  control,
}: {
  control: Control<T>
}) {
  return (
    <TextField
      control={control}
      name={"leftOn" as Path<T>}
      label="Last working day"
      type="date"
      max={campusToday()}
      description="Payroll pays them up to and including this day."
    />
  )
}

export function EditStaffButton({
  member,
  hasContract,
}: {
  member: StaffUpdateValues
  hasContract: boolean
}) {
  const form = useForm<StaffUpdateValues>({
    resolver: zodResolver(staffUpdateSchema),
    defaultValues: member,
  })
  const status = useWatch({ control: form.control, name: "status" })
  const d = useStaffDialog(form, updateStaff, "Staff member updated")

  return (
    <>
      <Button
        onClick={() => {
          form.reset(member)
          d.setOpen(true)
        }}
      >
        <Pencil /> Edit
      </Button>
      <Dialog open={d.open} onOpenChange={d.setOpen}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit staff member</DialogTitle>
            <DialogDescription>
              Their login follows these details; an inactive member cannot sign
              in.
            </DialogDescription>
          </DialogHeader>
          <form
            id="edit-staff"
            onSubmit={d.submit}
            noValidate
            className="grid gap-4 sm:grid-cols-2"
          >
            <StaffFields control={form.control} hasContract={hasContract} />
            <SelectField
              control={form.control}
              name="status"
              label="Status"
              required
              options={options(["Active", "On leave", "Inactive"])}
              onValueChange={(v) =>
                v === "Inactive" &&
                !form.getValues("leftOn") &&
                form.setValue("leftOn", campusToday())
              }
            />
            {status === "Inactive" && <LeftOnField control={form.control} />}
          </form>
          <DialogFooter>
            <Button variant="outline" onClick={() => d.setOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="edit-staff"
              disabled={form.formState.isSubmitting}
            >
              {form.formState.isSubmitting && (
                <Loader2 className="animate-spin" />
              )}
              Save changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

/** For a record-only staff member: pick a role and send the invite link. */
export function GiveStaffLoginButton({
  staffId,
  name,
  loginRoles,
}: {
  staffId: string
  name: string
  loginRoles: RoleChoice[]
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  // Least access first; the admin picks a wider role on purpose.
  const [role, setRole] = useState<string>("front_desk")
  const [link, setLink] = useState<InviteSent | null>(null)
  const [pending, startSaving] = useTransition()

  const give = () =>
    startSaving(async () => {
      const result = await giveStaffLogin({ id: staffId, role })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      setOpen(false)
      setLink(result.data)
      router.refresh()
    })

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <KeyRound /> Give login
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Give {name} a login</DialogTitle>
            <DialogDescription>
              They get an invite link to set a password. The role decides what
              they can open.
            </DialogDescription>
          </DialogHeader>
          <ChoiceField
            id="staff-login-role"
            label="Role"
            value={role}
            options={loginRoles}
            onChange={setRole}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button disabled={pending} onClick={give}>
              {pending && <Loader2 className="animate-spin" />}
              Give login
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <InviteLinkDialog invite={link} onClose={() => setLink(null)} />
    </>
  )
}
