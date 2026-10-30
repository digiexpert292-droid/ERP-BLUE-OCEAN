import { z } from "zod"

const phone = z
  .string()
  .trim()
  .regex(
    /^\+?[\d\s-]{10,16}$/,
    "Enter a valid phone number, e.g. +92 300 1234567",
  )
const optionalEmail = z.union([z.literal(""), z.email("Enter a valid email")])

export const studentSchema = z.object({
  name: z.string().trim().min(3, "Enter the full name"),
  fatherName: z.string().trim().min(3, "Enter the father's name"),
  gender: z.enum(["Male", "Female"], "Select gender"),
  dob: z.string().min(1, "Enter date of birth"),
  cnic: z
    .string()
    .trim()
    .regex(
      /^(\d{5}-\d{7}-\d|[A-Z]{2}\d{7})$/,
      "Use 12345-1234567-1 (CNIC/B-Form) or a passport number",
    ),
  phone,
  email: z.email("Enter a valid email"),
  address: z.string().trim().min(5, "Enter the address"),
  city: z.string().trim().min(2, "Enter the city"),
  country: z.string().min(1, "Select the country"),
  guardianName: z.string().trim().min(3, "Enter the guardian's name"),
  guardianRelation: z.string().min(1, "Select the relation"),
  guardianPhone: phone,
  guardianEmail: optionalEmail,
  parentPortal: z.boolean(),
  courseId: z.string().min(1, "Select a course"),
  batchId: z.string().min(1, "Select a batch"),
  notes: z.string().optional(),
})
export type StudentFormValues = z.infer<typeof studentSchema>

export const trainerSchema = z.object({
  name: z.string().trim().min(3, "Enter the full name"),
  email: z.email("Enter a valid email"),
  phone,
  type: z.enum(["Full-time", "Visiting"], "Select the contract type"),
  qualification: z.string().trim().min(2, "Enter the highest qualification"),
  subjects: z.string().trim().min(2, "Enter at least one subject"),
  ratePerHour: z.string().regex(/^\d+$/, "Enter the rate in whole PKR"),
  city: z.string().trim().min(2, "Enter the city"),
})
export type TrainerFormValues = z.infer<typeof trainerSchema>
