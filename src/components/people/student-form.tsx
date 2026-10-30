"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { FileUp, Loader2, Save } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  FormSection,
  SelectField,
  SwitchField,
  TextareaField,
  TextField,
  type Option,
} from "@/components/forms/form-fields"
import {
  batches,
  courseById,
  courses,
  intakeById,
  totalFee,
} from "@/lib/mock/academics"
import { formatMoney } from "@/lib/format"
import { studentSchema, type StudentFormValues } from "@/lib/validators/people"

const documents = [
  "CNIC / B-Form",
  "Matric certificate",
  "Intermediate certificate",
  "Passport photo",
  "Equivalence letter",
]

const countries: Option[] = [
  "Pakistan",
  "Saudi Arabia",
  "Spain",
  "Portugal",
  "Other",
].map((c) => ({
  value: c,
  label: c,
}))

export function StudentForm() {
  const router = useRouter()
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
      parentPortal: true,
      courseId: "",
      batchId: "",
      notes: "",
    },
  })
  const { control } = form
  const courseId = useWatch({ control, name: "courseId" })
  const batchId = useWatch({ control, name: "batchId" })

  const courseOptions = courses
    .filter((c) => c.status === "Active")
    .map((c) => ({ value: c.id, label: c.name }))
  const batchOptions = batches
    .filter((b) => b.courseId === courseId && b.status !== "Completed")
    .map((b) => ({
      value: b.id,
      label: `${b.code} · ${intakeById(b.intakeId).name} · ${b.mode}`,
    }))
  const course = courseId ? courseById(courseId) : null
  const batch = batches.find((b) => b.id === batchId)

  async function onSubmit(values: StudentFormValues) {
    await new Promise((r) => setTimeout(r, 600)) // stands in for the API call
    toast.success(`${values.name} added`, {
      description:
        "Student ID BO-2432 created, invoice raised and login details sent. (Demo)",
    })
    router.push("/admin/students")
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
            <SelectField
              control={control}
              name="country"
              label="Country"
              required
              options={countries}
            />
          </FormSection>

          <FormSection
            title="Guardian"
            description="Parent or guardian for alerts and the optional parent login."
          >
            <TextField
              control={control}
              name="guardianName"
              label="Guardian name"
              required
            />
            <SelectField
              control={control}
              name="guardianRelation"
              label="Relation"
              required
              options={["Father", "Mother", "Guardian"].map((r) => ({
                value: r,
                label: r,
              }))}
            />
            <TextField
              control={control}
              name="guardianPhone"
              label="Guardian phone"
              required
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
            description="The fee invoice is created from the course fee plan."
          >
            <SelectField
              control={control}
              name="courseId"
              label="Course"
              required
              options={courseOptions}
              onValueChange={() => form.setValue("batchId", "")}
              className="sm:col-span-2"
            />
            <SelectField
              control={control}
              name="batchId"
              label="Batch"
              required
              options={batchOptions}
              disabled={!courseId}
              placeholder={
                courseId ? "Select a batch" : "Choose a course first"
              }
              className="sm:col-span-2"
            />
            {course && (
              <div className="grid gap-1 rounded-lg bg-muted/60 p-3 text-sm sm:col-span-2">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    Admission + tuition + exam
                  </span>
                  <span className="font-semibold tabular-nums">
                    {formatMoney(totalFee(course))}
                  </span>
                </div>
                {batch && (
                  <p className="text-xs text-muted-foreground">
                    Starts {batch.start} · {batch.mode} · capacity{" "}
                    {batch.capacity}
                  </p>
                )}
              </div>
            )}
          </FormSection>

          <FormSection
            title="Documents"
            description="Upload now or later; missing items show on the student profile."
          >
            {documents.map((d) => (
              <label
                key={d}
                className="flex cursor-pointer items-center gap-3 rounded-lg border border-dashed p-3 text-sm hover:border-ring hover:bg-accent/50"
              >
                <FileUp className="size-4 text-muted-foreground" />
                <span className="flex-1">{d}</span>
                <input
                  type="file"
                  className="sr-only"
                  accept=".pdf,.jpg,.jpeg,.png"
                />
                <span className="text-xs text-ocean-500 dark:text-wave-400">
                  Browse
                </span>
              </label>
            ))}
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
    </form>
  )
}
