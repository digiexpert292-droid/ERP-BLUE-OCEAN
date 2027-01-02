import { z } from "zod"
import { campusToday } from "@/lib/time"

/**
 * Pakistani phone number: +92 and 10 digits. Accepts the common ways people
 * type it (0300…, 92300…, +92 300-…) and stores one form: "+92 300 1234567".
 */
export const phone = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s-]/g, ""))
  .pipe(
    z
      .string()
      .regex(
        /^(?:\+92|0092|92|0)?\d{10}$/,
        "Enter a Pakistani number: +92 and 10 digits, e.g. +92 300 1234567",
      ),
  )
  .transform((v) => {
    const digits = v.slice(-10)
    return `+92 ${digits.slice(0, 3)} ${digits.slice(3)}`
  })
const optionalEmail = z.union([z.literal(""), z.email("Enter a valid email")])

/** How a guardian is related to a student. */
export const guardianRelations = ["Father", "Mother", "Guardian"] as const

/** Age limits for a student, by date of birth. */
export const MIN_STUDENT_AGE = 10
export const MAX_STUDENT_AGE = 70

/** Whole years between a date of birth and a day, both "YYYY-MM-DD". */
export function ageOn(dob: string, day: string): number {
  const years = Number(day.slice(0, 4)) - Number(dob.slice(0, 4))
  return day.slice(5) < dob.slice(5) ? years - 1 : years
}

/** Personal and contact details, shared by Add student and Edit student. */
const studentDetails = {
  name: z.string().trim().min(3, "Enter the full name").max(120),
  fatherName: z.string().trim().min(3, "Enter the father's name").max(120),
  gender: z.enum(["Male", "Female"], "Select gender"),
  dob: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter date of birth")
    .refine((d) => d < campusToday(), "Date of birth can't be today or later")
    .refine(
      (d) => ageOn(d, campusToday()) >= MIN_STUDENT_AGE,
      `A student must be at least ${MIN_STUDENT_AGE} years old`,
    )
    .refine(
      (d) => ageOn(d, campusToday()) <= MAX_STUDENT_AGE,
      `Check the date of birth: over ${MAX_STUDENT_AGE} years old`,
    ),
  cnic: z
    .string()
    .trim()
    .toUpperCase()
    .regex(
      /^(\d{5}-\d{7}-\d|[A-Z]{2}\d{7})$/,
      "Use 12345-1234567-1 (CNIC/B-Form) or a passport number",
    ),
  phone,
  email: z.email("Enter a valid email").max(191),
  address: z.string().trim().min(5, "Enter the address").max(255),
  city: z.string().trim().min(2, "Enter the city").max(80),
  country: z.string().min(1, "Select the country").max(80),
}

/** Add student. The guardian and the batch are optional (added later if not known). */
export const studentSchema = z
  .object({
    ...studentDetails,
    guardianName: z.string().trim().max(120),
    guardianRelation: z.string().max(20),
    guardianPhone: z.union([z.literal(""), phone]),
    guardianEmail: optionalEmail,
    parentPortal: z.boolean(),
    courseId: z.string(),
    batchId: z.string(),
    /** Empty when the course has no active fee plan, or only one (also when left out). */
    feePlanId: z.string().catch(""),
    notes: z.string().max(2000).optional(),
  })
  .refine((v) => !v.guardianName || v.guardianPhone, {
    message: "Enter the guardian's phone",
    path: ["guardianPhone"],
  })
  .refine((v) => !v.guardianPhone || v.guardianName.length >= 3, {
    message: "Enter the guardian's name",
    path: ["guardianName"],
  })
  .refine((v) => !v.guardianName || !v.parentPortal || v.guardianEmail, {
    message: "Add the guardian's email; the parent login invite goes there",
    path: ["guardianEmail"],
  })
export type StudentFormValues = z.infer<typeof studentSchema>

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose the date")

/** Trainer fields; use `trainerSchema` (or extend this and add `salaryRule`). */
export const trainerFields = z.object({
  name: z.string().trim().min(3, "Enter the full name").max(120),
  email: z.email("Enter a valid email").max(191),
  phone,
  type: z.enum(["Full-time", "Visiting"], "Select the contract type"),
  qualification: z
    .string()
    .trim()
    .min(2, "Enter the highest qualification")
    .max(120),
  subjects: z.string().trim().min(2, "Enter at least one subject").max(255),
  ratePerHour: z
    .string()
    .regex(/^\d{1,7}$/, "Enter the rate in whole PKR")
    .refine((v) => Number(v) > 0, "The hourly rate must be more than 0"),
  /** Full-time only, whole PKR; "" for a visiting trainer. */
  monthlySalary: z.string().regex(/^\d{0,8}$/, "Enter the salary in whole PKR"),
  city: z.string().trim().min(2, "Enter the city").max(80),
  /** A monthly salary counts from this day; today when adding without one. */
  joined: isoDate.optional(),
})

/** A full-time trainer needs a monthly salary; a visiting one is paid per hour only. */
const hasSalary = (v: { type: string; monthlySalary: string }) =>
  v.type !== "Full-time" || Number(v.monthlySalary) > 0
const salaryMessage = {
  message: "Enter the monthly salary for a full-time trainer",
  path: ["monthlySalary"],
}
export const salaryRule: [typeof hasSalary, typeof salaryMessage] = [
  hasSalary,
  salaryMessage,
]

export const trainerSchema = trainerFields.refine(...salaryRule)
export type TrainerFormValues = z.infer<typeof trainerSchema>

/** Edit student details (guardians and enrolments are managed on their own tabs). */
export const studentUpdateSchema = z.object({
  id: z.string().min(1),
  ...studentDetails,
  status: z.enum(["Enrolled", "Active", "On hold", "Completed", "Withdrawn"]),
})
export type StudentUpdateValues = z.infer<typeof studentUpdateSchema>

export const staffDepartments = [
  "Management",
  "Academics",
  "Accounts",
  "Front desk",
  "HR",
  "Support",
] as const

/** Last working day, for someone set to Inactive; payroll pays up to it. */
export const leftOn = z.union([z.literal(""), isoDate]).optional()

const staffDetails = {
  name: z.string().trim().min(3, "Enter the full name").max(120),
  designation: z.string().trim().min(2, "Enter the designation").max(80),
  department: z.enum(staffDepartments, "Select the department"),
  email: z.email("Enter a valid email").max(191),
  phone,
  joined: isoDate,
  /** Empty for a permanent contract. */
  contractEnd: z.union([z.literal(""), isoDate]),
  salary: z
    .string()
    .regex(/^\d{1,9}$/, "Enter the monthly salary in whole PKR")
    .refine((v) => Number(v) > 0, "The monthly salary must be more than 0"),
}

const contractAfterJoining = <
  T extends { joined: string; contractEnd: string },
>(
  v: T,
) => !v.contractEnd || v.contractEnd >= v.joined
const contractMessage = {
  message: "The contract must end after the joining date",
  path: ["contractEnd"],
}

/** Add staff member; `loginRole` empty means no login. */
export const staffSchema = z
  .object({
    ...staffDetails,
    /** Role key; the server checks it is an office role. */
    loginRole: z.string().max(60),
  })
  .refine(contractAfterJoining, contractMessage)
export type StaffFormValues = z.infer<typeof staffSchema>

export const staffUpdateSchema = z
  .object({
    id: z.string().min(1),
    ...staffDetails,
    status: z.enum(["Active", "On leave", "Inactive"]),
    leftOn,
  })
  .refine(contractAfterJoining, contractMessage)
export type StaffUpdateValues = z.infer<typeof staffUpdateSchema>
