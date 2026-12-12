import { Card } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { StatusBadge } from "@/components/shared/status-badge"
import { gradeTone } from "@/components/exams/exam-ui"
import type { UnitResult } from "@/lib/exam-rules"

/** A student's unit results, published or still on their way (staff view). */
export function StudentResultsTable({ results }: { results: UnitResult[] }) {
  return (
    <Card className="gap-0 overflow-hidden py-0">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Unit</TableHead>
            <TableHead className="text-right">Coursework</TableHead>
            <TableHead className="text-right">Exam</TableHead>
            <TableHead className="text-right">Final</TableHead>
            <TableHead>Grade</TableHead>
            <TableHead className="text-right">Credits</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {results.map((r) => (
            <TableRow key={r.unit}>
              <TableCell>
                Unit {r.unitNo}: {r.unit}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {r.coursework ?? "—"}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {r.exam ?? "Absent"}
              </TableCell>
              <TableCell className="text-right font-medium tabular-nums">
                {r.score}%
              </TableCell>
              <TableCell>
                <StatusBadge status={r.grade} tone={gradeTone[r.grade]} />
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {r.passing ? r.credits : 0}
              </TableCell>
              <TableCell>
                <StatusBadge status={r.status} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  )
}
