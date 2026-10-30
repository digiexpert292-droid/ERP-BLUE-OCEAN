"use client"

import { useRef, useState } from "react"
import { useRouter } from "next/navigation"
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
  XCircle,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { batches } from "@/lib/mock/academics"
import { students } from "@/lib/mock/people"
import { downloadText, parseCsv } from "@/lib/csv"
import { cn } from "@/lib/utils"

const HEADERS = [
  "name",
  "father_name",
  "gender",
  "cnic",
  "phone",
  "email",
  "city",
  "batch_code",
]

const TEMPLATE = [
  HEADERS.join(","),
  "Ahmed Raza,Muhammad Raza,Male,34101-1234567-1,+92 300 1112223,ahmed.raza@example.com,Gujranwala,HNC Business B3",
  "Iqra Batool,Ghulam Abbas,Female,34101-7654321-2,+92 301 4445556,iqra.batool@example.com,Gujranwala,HNC Business B3",
].join("\n")

// Sample with mistakes so the validation preview has something to show.
const SAMPLE = [
  TEMPLATE,
  "Usman Ghani,Abdul Ghani,Male,3410112345671,+92 302 7778889,usman.ghani@example.com,Gujranwala,HNC Business B3",
  "Hafsa Noor,Noor Ahmed,Female,34101-2223334-2,+92 303 1231231,areeba.2431@student.bo,Gujranwala,HND Business B2",
  "Kashif Ali,Ali Akbar,Male,34101-9998887-1,0300,kashif@example,Lahore,BTEC Science S9",
].join("\n")

type ParsedRow = {
  line: number
  values: Record<string, string>
  errors: string[]
}

const existingEmails = new Set(students.map((s) => s.email))
const batchCodes = new Set(batches.map((b) => b.code))

function validate(values: Record<string, string>): string[] {
  const errors: string[] = []
  if ((values.name ?? "").trim().length < 3) errors.push("Name is too short")
  if (!/^(\d{5}-\d{7}-\d|[A-Z]{2}\d{7})$/.test(values.cnic ?? ""))
    errors.push("CNIC format 12345-1234567-1")
  if (!/^\+?[\d\s-]{10,16}$/.test(values.phone ?? ""))
    errors.push("Invalid phone")
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email ?? ""))
    errors.push("Invalid email")
  else if (existingEmails.has(values.email!))
    errors.push("Email already registered")
  if (!["Male", "Female"].includes(values.gender ?? ""))
    errors.push("Gender must be Male or Female")
  if (!batchCodes.has(values.batch_code ?? ""))
    errors.push("Unknown batch code")
  return errors
}

export function StudentImport() {
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  const [fileName, setFileName] = useState<string | null>(null)
  const [rows, setRows] = useState<ParsedRow[] | null>(null)
  const [headerError, setHeaderError] = useState<string | null>(null)

  function load(text: string, name: string) {
    const [header, ...body] = parseCsv(text)
    const cols = (header ?? []).map((h) => h.trim().toLowerCase())
    const missing = HEADERS.filter((h) => !cols.includes(h))
    setFileName(name)
    if (missing.length) {
      setHeaderError(`Missing columns: ${missing.join(", ")}`)
      setRows(null)
      return
    }
    setHeaderError(null)
    setRows(
      body.map((cells, i) => {
        const values = Object.fromEntries(
          cols.map((c, k) => [c, (cells[k] ?? "").trim()]),
        )
        return { line: i + 2, values, errors: validate(values) }
      }),
    )
  }

  async function onFile(file: File | undefined) {
    if (!file) return
    load(await file.text(), file.name)
  }

  const valid = rows?.filter((r) => r.errors.length === 0) ?? []
  const invalid = (rows?.length ?? 0) - valid.length

  return (
    <div className="grid gap-4">
      <Card className="gap-0 py-0">
        <CardContent className="p-5">
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              onFile(e.dataTransfer.files[0])
            }}
            className="flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-6 py-10 text-center"
          >
            <span className="grid size-12 place-items-center rounded-2xl bg-wave-100 text-navy-700 dark:bg-wave-400/15 dark:text-wave-400">
              <FileSpreadsheet className="size-6" />
            </span>
            <div>
              <p className="font-medium">
                {fileName ?? "Drop a CSV file here"}
              </p>
              <p className="text-sm text-muted-foreground">
                Columns: {HEADERS.join(", ")}
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={() => inputRef.current?.click()}>
                <Upload /> Choose file
              </Button>
              <Button
                variant="outline"
                onClick={() => downloadText("students-template.csv", TEMPLATE)}
              >
                <Download /> Template
              </Button>
              <Button
                variant="ghost"
                onClick={() => load(SAMPLE, "sample-students.csv")}
              >
                Try a sample file
              </Button>
            </div>
            <input
              ref={inputRef}
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              onChange={(e) => onFile(e.target.files?.[0])}
            />
          </div>
          {headerError && (
            <p
              className="mt-3 text-sm font-medium text-destructive"
              role="alert"
            >
              {headerError}
            </p>
          )}
        </CardContent>
      </Card>

      {rows && (
        <Card className="gap-0 py-0">
          <CardContent className="p-0">
            <div className="flex flex-wrap items-center gap-3 border-b p-4">
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-success">
                <CheckCircle2 className="size-4" /> {valid.length} ready
              </span>
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-destructive">
                <XCircle className="size-4" /> {invalid} with errors (skipped)
              </span>
              <Button
                className="ml-auto"
                disabled={!valid.length}
                onClick={() => {
                  toast.success(`${valid.length} students imported`, {
                    description:
                      "Records created and login invites queued. (Demo)",
                  })
                  router.push("/admin/students")
                }}
              >
                Import {valid.length} students
              </Button>
            </div>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow>
                    <TableHead className="w-12">Row</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Batch</TableHead>
                    <TableHead>Result</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r) => (
                    <TableRow
                      key={r.line}
                      className={cn(r.errors.length && "bg-destructive/5")}
                    >
                      <TableCell className="text-muted-foreground tabular-nums">
                        {r.line}
                      </TableCell>
                      <TableCell className="font-medium">
                        {r.values.name}
                      </TableCell>
                      <TableCell>{r.values.email}</TableCell>
                      <TableCell>{r.values.phone}</TableCell>
                      <TableCell>{r.values.batch_code}</TableCell>
                      <TableCell className="whitespace-normal">
                        {r.errors.length ? (
                          <span className="text-xs text-destructive">
                            {r.errors.join(" · ")}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-success">
                            <CheckCircle2 className="size-3.5" /> Ready
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
