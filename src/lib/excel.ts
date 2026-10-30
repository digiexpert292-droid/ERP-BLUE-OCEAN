import { downloadText } from "@/lib/csv"

export type SheetRow = Record<string, string | number | null | undefined>

const escape = (v: string) =>
  v
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")

/**
 * Excel workbook in SpreadsheetML (XML), which Excel opens directly as .xls —
 * no library needed. One sheet per entry; numbers stay numbers.
 */
export function workbookXml(sheets: { name: string; rows: SheetRow[] }[]) {
  const sheetXml = sheets
    .map(({ name, rows }) => {
      const cols = rows[0] ? Object.keys(rows[0]) : []
      const header = `<Row>${cols
        .map(
          (c) =>
            `<Cell ss:StyleID="h"><Data ss:Type="String">${escape(c)}</Data></Cell>`,
        )
        .join("")}</Row>`
      const body = rows
        .map(
          (r) =>
            `<Row>${cols
              .map((c) => {
                const v = r[c]
                return typeof v === "number"
                  ? `<Cell><Data ss:Type="Number">${v}</Data></Cell>`
                  : `<Cell><Data ss:Type="String">${escape(String(v ?? ""))}</Data></Cell>`
              })
              .join("")}</Row>`,
        )
        .join("")
      return `<Worksheet ss:Name="${escape(name.slice(0, 31))}"><Table>${header}${body}</Table></Worksheet>`
    })
    .join("")
  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
<Styles><Style ss:ID="h"><Font ss:Bold="1"/><Interior ss:Color="#E6F4FA" ss:Pattern="Solid"/></Style></Styles>
${sheetXml}
</Workbook>`
}

export function downloadExcel(
  filename: string,
  sheets: { name: string; rows: SheetRow[] }[],
) {
  downloadText(
    filename.endsWith(".xls") ? filename : `${filename}.xls`,
    workbookXml(sheets),
    "application/vnd.ms-excel",
  )
}

export function downloadCsvRows(filename: string, rows: SheetRow[]) {
  const cols = rows[0] ? Object.keys(rows[0]) : []
  const cell = (v: SheetRow[string]) =>
    `"${String(v ?? "").replace(/"/g, '""')}"`
  downloadText(
    filename.endsWith(".csv") ? filename : `${filename}.csv`,
    [
      cols.map(cell).join(","),
      ...rows.map((r) => cols.map((c) => cell(r[c])).join(",")),
    ].join("\n"),
  )
}
