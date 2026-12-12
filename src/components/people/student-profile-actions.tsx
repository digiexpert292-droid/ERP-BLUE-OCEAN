"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2, Pencil, Send } from "lucide-react"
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
import { NotesPanel, type Note } from "@/components/people/notes-panel"
import {
  studentUpdateSchema,
  type StudentUpdateValues,
} from "@/lib/validators/people"
import type { InviteSent } from "@/server/modules/access/invites"
import {
  addStudentNote,
  inviteStudent,
  updateStudent,
} from "@/server/modules/students/actions"

const options = (values: string[]) =>
  values.map((v) => ({ value: v, label: v }))

const statuses = options([
  "Enrolled",
  "Active",
  "On hold",
  "Completed",
  "Withdrawn",
])

/** Edit details: personal, contact and status. Guardians and enrolments have their own tabs. */
export function EditStudentButton({
  student,
}: {
  student: StudentUpdateValues
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const form = useForm<StudentUpdateValues>({
    resolver: zodResolver(studentUpdateSchema),
    defaultValues: student,
  })
  const { control } = form

  async function onSubmit(values: StudentUpdateValues) {
    const result = await updateStudent(values)
    if (!result.ok) {
      for (const [field, messages] of Object.entries(result.fieldErrors ?? {}))
        form.setError(field as keyof StudentUpdateValues, {
          message: messages[0],
        })
      toast.error(result.error)
      return
    }
    toast.success("Student updated")
    setOpen(false)
    router.refresh()
  }

  return (
    <>
      <Button
        onClick={() => {
          form.reset(student)
          setOpen(true)
        }}
      >
        <Pencil /> Edit
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit student</DialogTitle>
            <DialogDescription>
              Personal and contact details, and the student&apos;s status.
            </DialogDescription>
          </DialogHeader>
          <form
            id="edit-student"
            onSubmit={form.handleSubmit(onSubmit)}
            noValidate
            className="grid gap-4 sm:grid-cols-2"
          >
            <TextField
              control={control}
              name="name"
              label="Full name"
              required
            />
            <TextField
              control={control}
              name="fatherName"
              label="Father's name"
              required
            />
            <SelectField
              control={control}
              name="gender"
              label="Gender"
              required
              options={options(["Male", "Female"])}
            />
            <TextField
              control={control}
              name="dob"
              label="Date of birth"
              type="date"
              required
            />
            <TextField
              control={control}
              name="cnic"
              label="CNIC / B-Form / passport"
              required
            />
            <SelectField
              control={control}
              name="status"
              label="Status"
              required
              options={statuses}
            />
            <TextField control={control} name="phone" label="Phone" required />
            <TextField
              control={control}
              name="email"
              label="Email"
              type="email"
              required
            />
            <TextField
              control={control}
              name="address"
              label="Address"
              required
              className="sm:col-span-2"
            />
            <TextField control={control} name="city" label="City" required />
          </form>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="edit-student"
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

export function StudentNotes({
  studentId,
  initial,
}: {
  studentId: string
  initial: Note[]
}) {
  return (
    <NotesPanel
      initial={initial}
      save={(body) => addStudentNote({ studentId, body })}
    />
  )
}

/** Gives the student a portal login or sends a fresh invite link. */
export function StudentLoginButton({
  studentId,
  status,
}: {
  studentId: string
  status: "Active" | "Invited" | "Deactivated" | null
}) {
  const router = useRouter()
  const [invite, setInvite] = useState<InviteSent | null>(null)
  const [pending, startPending] = useTransition()
  if (status === "Active" || status === "Deactivated") return null

  const send = () =>
    startPending(async () => {
      const result = await inviteStudent({ studentId })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      setInvite(result.data)
      router.refresh()
    })

  return (
    <>
      <Button variant="outline" disabled={pending} onClick={send}>
        {pending ? <Loader2 className="animate-spin" /> : <Send />}
        {status === "Invited" ? "Send invite again" : "Give portal login"}
      </Button>
      <InviteLinkDialog invite={invite} onClose={() => setInvite(null)} />
    </>
  )
}
