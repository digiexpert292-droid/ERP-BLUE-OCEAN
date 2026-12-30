"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2, Save } from "lucide-react"
import { toast } from "sonner"
import { InviteLinkDialog } from "@/components/access/invite-link-dialog"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  FormSection,
  SelectField,
  SwitchField,
  TextareaField,
  TextField,
} from "@/components/forms/form-fields"
import { studentSchema, type StudentFormValues } from "@/lib/validators/people"
import type { InviteSent } from "@/server/modules/access/invites"
import { createStudent } from "@/server/modules/students/actions"
import type { OpenBatch } from "@/server/modules/students/students"

export function StudentForm({ batches }: { batches: OpenBatch[] }) {
  const router = useRouter()
  const [parentInvite, setParentInvite] = useState<InviteSent | null>(null)
  const form = useForm<StudentFormValues>({
    resolver: zodResolver(studentSchema),
    defaultValues: {
      name: "",
      fatherName: "",
      dob: "",
      cnic: "",
      phone: "",
      email: "",
      address: "",
      city: "Gujranwala",
      country: "Pakistan",
      guardianName: "",
      guardianRelation: "Father",
      guardianPhone: "",
      guardianEmail: "",
      parentPortal: false,
      courseId: "",
      batchId: "",
      feePlanId: "",
      notes: "",
    },
  })
  const { control } = form
  const courseId = useWatch({ control, name: "courseId" })

  const courseOptions = [
    ...new Map(batches.map((b) => [b.courseId, b.course])).entries(),
  ].map(([value, label]) => ({ value, label }))
  const batchOptions = batches
    .filter((b) => b.courseId === courseId)
    .map((b) => ({ value: b.id, label: b.label }))
  // Every batch of a course carries the same plans.
  const plansFor = (course: string) =>
    batches.find((b) => b.courseId === course)?.plans ?? []
  const planOptions = plansFor(courseId)

  function chooseCourse(course: string) {
    const plans = plansFor(course)
    form.setValue("batchId", "")
    form.setValue("feePlanId", plans.length === 1 ? plans[0]!.value : "")
  }

  async function onSubmit(values: StudentFormValues) {
    const result = await createStudent(values)
    if (!result.ok) {
      for (const [field, messages] of Object.entries(result.fieldErrors ?? {}))
        form.setError(field as keyof StudentFormValues, {
          message: messages[0],
        })
      toast.error(result.error)
      return
    }
    toast.success(`${values.name} added`, {
      description: `Student ID ${result.data.studentNo}.`,
    })
    // Pages are kept alive between visits: start the next student blank.
    form.reset()
    // The parent's link is shown first; closing it goes on to the list.
    if (result.data.parentInvite) setParentInvite(result.data.parentInvite)
    else openList()
  }

  function openList() {
    router.push("/admin/students")
    router.refresh()
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
      <Card className="gap-0 py-0">
        <CardContent className="grid gap-8 p-5 sm:p-6">
          <FormSection
            title="Personal details"
            description="As written on CNIC, B-Form or passport."
          >
            <TextField
              control={control}
              name="name"
              label="Full name"
              required
              autoComplete="off"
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
              options={[
                { value: "Male", label: "Male" },
                { value: "Female", label: "Female" },
              ]}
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
              placeholder="34101-1234567-1"
              required
            />
          </FormSection>

          <FormSection
            title="Contact"
            description="Used for login details and notifications."
          >
            <TextField
              control={control}
              name="phone"
              label="Phone"
              placeholder="+92 300 1234567"
              required
            />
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
          </FormSection>

          <FormSection
            title="Guardian"
            description="Optional. Parent or guardian for alerts and the parent login."
          >
            <TextField
              control={control}
              name="guardianName"
              label="Guardian name"
            />
            <SelectField
              control={control}
              name="guardianRelation"
              label="Relation"
              options={["Father", "Mother", "Guardian"].map((r) => ({
                value: r,
                label: r,
              }))}
            />
            <TextField
              control={control}
              name="guardianPhone"
              label="Guardian phone"
            />
            <TextField
              control={control}
              name="guardianEmail"
              label="Guardian email"
              type="email"
            />
            <SwitchField
              control={control}
              name="parentPortal"
              label="Give parent portal access"
              description="View-only access to this student's attendance, results and fees."
              className="sm:col-span-2"
            />
          </FormSection>

          <FormSection
            title="Programme & batch"
            description="Optional. Only batches that have not finished and have a free seat are listed. The fee invoice is made from the course's fee plan."
          >
            <SelectField
              control={control}
              name="courseId"
              label="Course"
              options={courseOptions}
              onValueChange={chooseCourse}
              className="sm:col-span-2"
            />
            <SelectField
              control={control}
              name="batchId"
              label="Batch"
              options={batchOptions}
              disabled={!courseId}
              placeholder={
                courseId ? "Select a batch" : "Choose a course first"
              }
              className="sm:col-span-2"
            />
            {planOptions.length > 0 && (
              <SelectField
                control={control}
                name="feePlanId"
                label="Fee plan"
                options={planOptions}
                placeholder="Select a fee plan"
                className="sm:col-span-2"
              />
            )}
          </FormSection>

          <FormSection
            title="Notes"
            description="Documents are added from the student profile."
          >
            <TextareaField
              control={control}
              name="notes"
              label="Notes"
              placeholder="Anything the academic team should know"
              className="sm:col-span-2"
            />
          </FormSection>
        </CardContent>
      </Card>

      <div className="sticky bottom-0 z-10 -mx-4 mt-4 flex justify-end gap-2 border-t bg-background/90 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link href="/admin/students" />}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? (
            <Loader2 className="animate-spin" />
          ) : (
            <Save />
          )}
          Save student
        </Button>
      </div>
      <InviteLinkDialog
        invite={parentInvite}
        onClose={() => {
          setParentInvite(null)
          openList()
        }}
      />
    </form>
  )
}
