import "server-only"
import { z } from "zod"
import {
  MAX_IMPORT_ROWS,
  checkImportRow,
  type ImportRow,
} from "@/lib/student-import"
import type { StudentFormValues } from "@/lib/validators/people"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantDb, TenantTx } from "@/server/db/tenant-scope"
import { requirePermission } from "@/server/guards/guards"
import { notFinished, seated } from "@/server/modules/enrolments/enrolments"
import { insertStudent } from "./students"

// Students CSV import. Every row is checked (form rules, repeats inside the
// file, students already on file, batch code and seats); the import saves all
// rows in one transaction, or none when any row has an error.

export const importSchema = z.object({
  rows: z
    .array(
      z.object({
        line: z.number().int().min(1),
        values: z.record(z.string(), z.string().max(255)),
      }),
    )
    .min(1, "The file has no rows.")
    .max(MAX_IMPORT_ROWS, `Import at most ${MAX_IMPORT_ROWS} rows at a time.`),
})

export type RowResult = { line: number; errors: string[] }

type Checked = RowResult & { student: StudentFormValues | null }

async function checkRows(
  db: TenantDb | TenantTx,
  rows: ImportRow[],
): Promise<Checked[]> {
  const shaped = rows.map((r) => ({
    line: r.line,
    ...checkImportRow(r.values),
    values: r.values,
  }))
  const students = shaped.flatMap((r) => (r.ok ? [r.student] : []))

  const [logins, taken, batches] = await Promise.all([
    db.user.findMany({
      where: {
        email: {
          in: students.map((s) => s.email.toLowerCase()),
          mode: "insensitive",
        },
      },
      select: { email: true },
    }),
    db.student.findMany({
      where: {
        OR: [
          {
            email: {
              in: students.map((s) => s.email.toLowerCase()),
              mode: "insensitive",
            },
          },
          { idNumber: { in: students.map((s) => s.cnic) } },
        ],
      },
      select: { email: true, idNumber: true },
    }),
    db.batch.findMany({
      where: {
        ...notFinished(),
        code: {
          in: [
            ...new Set(
              rows.map((r) => r.values.batch_code?.trim()).filter(Boolean),
            ),
          ] as string[],
          mode: "insensitive",
        },
      },
      select: {
        id: true,
        code: true,
        courseId: true,
        capacity: true,
        _count: { select: { enrolments: { where: seated } } },
        course: {
          select: {
            _count: { select: { feePlans: { where: { active: true } } } },
          },
        },
      },
    }),
  ])
  const loginEmails = new Set(logins.map((u) => u.email.toLowerCase()))
  const takenEmails = new Set(taken.map((t) => t.email.toLowerCase()))
  const takenIds = new Set(taken.map((t) => t.idNumber))
  const batchByCode = new Map(batches.map((b) => [b.code.toLowerCase(), b]))
  const seatsUsed = new Map(batches.map((b) => [b.id, b._count.enrolments]))
  const seenEmails = new Set<string>()
  const seenIds = new Set<string>()

  return shaped.map((r) => {
    if (!r.ok) return { line: r.line, errors: r.errors, student: null }
    const errors: string[] = []
    const email = r.student.email.toLowerCase()
    if (takenEmails.has(email)) errors.push("Email already registered")
    else if (loginEmails.has(email))
      errors.push("Email already belongs to a login here")
    else if (seenEmails.has(email)) errors.push("Email repeated in the file")
    if (takenIds.has(r.student.cnic)) errors.push("CNIC already registered")
    else if (seenIds.has(r.student.cnic))
      errors.push("CNIC repeated in the file")
    seenEmails.add(email)
    seenIds.add(r.student.cnic)

    let student: StudentFormValues = r.student
    const code = r.values.batch_code?.trim()
    if (code) {
      const batch = batchByCode.get(code.toLowerCase())
      if (!batch) errors.push("Unknown or finished batch code")
      else if ((seatsUsed.get(batch.id) ?? 0) >= batch.capacity)
        errors.push("Batch is full")
      // The file has no plan column, so the invoice needs a single plan.
      else if (batch.course._count.feePlans > 1)
        errors.push("Course has several fee plans; use New enrolment")
      else {
        // Earlier rows take seats first.
        if (!errors.length)
          seatsUsed.set(batch.id, (seatsUsed.get(batch.id) ?? 0) + 1)
        student = { ...student, courseId: batch.courseId, batchId: batch.id }
      }
    }
    return { line: r.line, errors, student: errors.length ? null : student }
  })
}

/** The preview: what each row would do, without saving. */
export async function previewStudentImport(
  ctx: Context,
  raw: unknown,
): Promise<RowResult[]> {
  await requirePermission(ctx, "students", "full")
  const { rows } = importSchema.parse(raw)
  return (await checkRows(ctx.db, rows)).map(({ line, errors }) => ({
    line,
    errors,
  }))
}

export function importStudentsFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ count: number; first: string; last: string }>> {
  return runAction(
    ctx,
    {
      input: importSchema,
      module: "core",
      permission: { module: "students", level: "full" },
      audit: (_input, r) => ({
        action: "create",
        module: "students",
        recordType: "student_import",
        recordId: r.first,
        summary: `${r.count} students imported (${r.first} – ${r.last})`,
      }),
    },
    async ({ tx }, input) => {
      const checked = await checkRows(tx, input.rows)
      const bad = checked.filter((r) => r.errors.length)
      if (bad.length)
        throw new ActionError(
          `${bad.length} row${bad.length === 1 ? " has" : "s have"} errors (line ${bad
            .slice(0, 5)
            .map((r) => r.line)
            .join(", ")}${bad.length > 5 ? "…" : ""}). Nothing was imported.`,
        )
      const saved = []
      for (const row of checked)
        saved.push(await insertStudent(tx, ctx, row.student!))
      return {
        count: saved.length,
        first: saved[0]!.studentNo,
        last: saved[saved.length - 1]!.studentNo,
      }
    },
    raw,
  )
}
