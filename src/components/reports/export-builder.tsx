"use client"

import { useState } from "react"
import { Download, FileSpreadsheet } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { SectionTitle } from "@/components/shared/info-list"
import { downloadCsvRows, downloadExcel, type SheetRow } from "@/lib/excel"
import { campusToday } from "@/lib/time"
import { cn } from "@/lib/utils"

export type Dataset = {
  key: string
  label: string
  description: string
  rows: SheetRow[]
}

export function ExportBuilder({ datasets }: { datasets: Dataset[] }) {
  const [picked, setPicked] = useState<string[]>([datasets[0]!.key])
  const [preview, setPreview] = useState(datasets[0]!.key)
  const chosen = datasets.filter((d) => picked.includes(d.key))
  const shown = datasets.find((d) => d.key === preview)!
  const cols = shown.rows[0] ? Object.keys(shown.rows[0]) : []

  function toggle(key: string, on: boolean) {
    setPicked((p) => (on ? [...p, key] : p.filter((k) => k !== key)))
    if (on) setPreview(key)
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
      <Card className="h-fit">
        <CardContent className="grid gap-4">
          <SectionTitle
            title="Data"
            description="Each choice becomes one sheet in the Excel file."
          />
          <ul className="grid gap-2">
            {datasets.map((d) => (
              <li key={d.key}>
                <label
                  className={cn(
                    "flex cursor-pointer gap-3 rounded-lg border p-3 hover:bg-accent/50",
                    preview === d.key && "border-primary",
                  )}
                  onMouseEnter={() => setPreview(d.key)}
                  onFocus={() => setPreview(d.key)}
                >
                  <Checkbox
                    checked={picked.includes(d.key)}
                    onCheckedChange={(c) => toggle(d.key, !!c)}
                    className="mt-0.5"
                  />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">
                      {d.label}{" "}
                      <span className="font-normal text-muted-foreground">
                        · {d.rows.length} rows
                      </span>
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {d.description}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <div className="grid gap-2">
            <Button
              disabled={!chosen.length}
              onClick={() => {
                downloadExcel(
                  `blue-ocean-export-${campusToday()}`,
                  chosen.map((d) => ({ name: d.label, rows: d.rows })),
                )
                toast.success(
                  `Excel file with ${chosen.length} sheet${chosen.length > 1 ? "s" : ""} downloaded`,
                )
              }}
            >
              <FileSpreadsheet /> Download Excel
            </Button>
            <Button
              variant="outline"
              disabled={chosen.length !== 1}
              onClick={() =>
                downloadCsvRows(
                  `${chosen[0]!.key}-${campusToday()}`,
                  chosen[0]!.rows,
                )
              }
            >
              <Download /> Download CSV
            </Button>
            {chosen.length > 1 && (
              <p className="text-xs text-muted-foreground">
                CSV holds one table; pick one set for CSV.
              </p>
            )}
          </div>
        </CardContent>
      </Card>
      <Card className="min-w-0 gap-0 py-0">
        <div className="border-b p-4">
          <h2 className="font-semibold">Preview · {shown.label}</h2>
          <p className="text-sm text-muted-foreground">
            {shown.rows.length > 8
              ? `First 8 of ${shown.rows.length} rows`
              : shown.rows.length === 1
                ? "1 row"
                : shown.rows.length
                  ? `All ${shown.rows.length} rows`
                  : "No rows yet"}
          </p>
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                {cols.map((c) => (
                  <TableHead key={c} className="whitespace-nowrap">
                    {c}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.rows.slice(0, 8).map((r, i) => (
                <TableRow key={i}>
                  {cols.map((c) => (
                    <TableCell key={c} className="whitespace-nowrap">
                      {String(r[c] ?? "")}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  )
}
