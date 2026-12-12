"use client"

import { useRef, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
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
import { downloadText, parseCsv } from "@/lib/csv"
import {
  MAX_IMPORT_ROWS,
  OPTIONAL_COLUMNS,
  STUDENT_IMPORT_HEADERS as HEADERS,
  STUDENT_IMPORT_TEMPLATE as TEMPLATE,
  checkImportRow,
} from "@/lib/student-import"
import {
  checkStudentImport,
  importStudents,
} from "@/server/modules/students/actions"
import { cn } from "@/lib/utils"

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

export function StudentImport() {
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  const [fileName, setFileName] = useState<string | null>(null)
  const [rows, setRows] = useState<ParsedRow[] | null>(null)
  const [headerError, setHeaderError] = useState<string | null>(null)
  const [checking, startChecking] = useTransition()
  const [importing, startImporting] = useTransition()

  function load(text: string, name: string) {
    const [header, ...body] = parseCsv(text)
    const cols = (header ?? []).map((h) => h.trim().toLowerCase())
    const missing = HEADERS.filter(
      (h) =>
        !cols.includes(h) &&
        !(OPTIONAL_COLUMNS as readonly string[]).includes(h),
    )
    setFileName(name)
    setRows(null)
    if (missing.length) {
      setHeaderError(`Missing columns: ${missing.join(", ")}`)
      return
    }
    const parsed = body
      .filter((cells) => cells.some((c) => c.trim()))
      .map((cells, i) => ({
        line: i + 2,
        values: Object.fromEntries(
          cols.map((c, k) => [c, (cells[k] ?? "").trim()]),
        ),
      }))
    if (parsed.length > MAX_IMPORT_ROWS) {
      setHeaderError(`Import at most ${MAX_IMPORT_ROWS} rows at a time.`)
      return
    }
    setHeaderError(null)
    // Show the form checks at once, then add the database checks from the server.
    setRows(
      parsed.map((r) => {
        const check = checkImportRow(r.values)
        return { ...r, errors: check.ok ? [] : check.errors }
      }),
    )
    if (!parsed.length) return
    startChecking(async () => {
      try {
        const results = await checkStudentImport({ rows: parsed })
        const byLine = new Map(results.map((r) => [r.line, r.errors]))
        setRows(parsed.map((r) => ({ ...r, errors: byLine.get(r.line) ?? [] })))
      } catch {
        toast.error("Could not check the rows against existing students.")
      }
    })
  }

  const runImport = () =>
    startImporting(async () => {
      const ready = (rows ?? []).filter((r) => r.errors.length === 0)
      const result = await importStudents({
        rows: ready.map(({ line, values }) => ({ line, values })),
      })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      toast.success(`${result.data.count} students imported`, {
        description: `Student IDs ${result.data.first} – ${result.data.last}.`,
      })
      router.push("/admin/students")
      router.refresh()
    })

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
              {checking && (
                <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" /> Checking against
                  existing students…
                </span>
              )}
              <Button
                className="ml-auto"
                disabled={!valid.length || checking || importing}
                onClick={runImport}
              >
                {importing && <Loader2 className="animate-spin" />}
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
