"use client"

import { FileSpreadsheet, Printer } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { downloadExcel, type SheetRow } from "@/lib/excel"

/** Excel download of the report's tables, and print / save as PDF of the page body. */
export function ReportExport({
  filename,
  sheets,
  printTargetId,
}: {
  filename: string
  sheets: { name: string; rows: SheetRow[] }[]
  printTargetId: string
}) {
  return (
    <>
      <Button
        variant="outline"
        onClick={() => {
          downloadExcel(filename, sheets)
          toast.success(`${filename}.xls downloaded`)
        }}
      >
        <FileSpreadsheet /> Excel
      </Button>
      <Button
        variant="outline"
        onClick={() => {
          const el = document.getElementById(printTargetId)
          el?.classList.add("print-area", "print-report")
          window.print()
          el?.classList.remove("print-area", "print-report")
        }}
      >
        <Printer /> PDF
      </Button>
    </>
  )
}
