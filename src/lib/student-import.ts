import { studentSchema, type StudentFormValues } from "@/lib/validators/people"

// Students CSV import: the columns, the template, and the per-row check. The
// browser uses the check for the preview; the server runs it again (with the
// database checks) before saving anything.

export const STUDENT_IMPORT_HEADERS = [
  "name",
  "father_name",
  "gender",
  "date_of_birth",
  "cnic",
  "phone",
  "email",
  "address",
  "city",
  "country",
  "batch_code",
] as const

/** Columns that may be left empty in a row. */
export const OPTIONAL_COLUMNS = ["country", "batch_code"] as const

export const STUDENT_IMPORT_TEMPLATE = [
  STUDENT_IMPORT_HEADERS.join(","),
  "Ahmed Raza,Muhammad Raza,Male,2006-03-14,34101-1234567-1,+92 300 1112223,ahmed.raza@example.com,House 4 Satellite Town,Gujranwala,Pakistan,",
  "Iqra Batool,Ghulam Abbas,Female,2005-11-02,34101-7654321-2,+92 301 4445556,iqra.batool@example.com,House 9 Model Town,Gujranwala,Pakistan,",
].join("\n")

/** Most rows one import may carry. */
export const MAX_IMPORT_ROWS = 500

export type ImportRow = { line: number; values: Record<string, string> }

/** The Add student input for one CSV row (no guardian; batch resolved by code later). */
export function rowToStudent(values: Record<string, string>) {
  return {
    name: values.name ?? "",
    fatherName: values.father_name ?? "",
    gender: values.gender ?? "",
    dob: values.date_of_birth ?? "",
    cnic: values.cnic ?? "",
    phone: values.phone ?? "",
    email: values.email ?? "",
    address: values.address ?? "",
    city: values.city ?? "",
    country: values.country || "Pakistan",
    guardianName: "",
    guardianRelation: "",
    guardianPhone: "",
    guardianEmail: "",
    parentPortal: false,
    courseId: "",
    batchId: "",
    feePlanId: "",
    notes: "",
  }
}

/** Checks a row on its own: the same rules as Add student. */
export function checkImportRow(
  values: Record<string, string>,
): { ok: true; student: StudentFormValues } | { ok: false; errors: string[] } {
  const parsed = studentSchema.safeParse(rowToStudent(values))
  if (parsed.success) return { ok: true, student: parsed.data }
  return {
    ok: false,
    errors: [...new Set(parsed.error.issues.map((i) => i.message))],
  }
}
