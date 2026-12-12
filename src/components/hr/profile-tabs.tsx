import { Card } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { monthName } from "@/components/hr/payslip"
import { TEACHING_LOAD, type Employee } from "@/lib/hr-rules"
import { formatMoney } from "@/lib/format"

// Server-rendered HR tabs for the trainer portal.

/** Hours taught per month and the pay they earn on top of any salary. */
export function HoursTaughtTab({
  employee: e,
  months,
}: {
  employee: Employee
  months: { month: string; hours: number }[]
}) {
  return (
    <Card className="gap-0 py-0">
      <Table>
        <TableHeader className="bg-muted/50">
          <TableRow>
            <TableHead>Month</TableHead>
            <TableHead className="text-right">Hours</TableHead>
            <TableHead className="text-right">Paid per hour</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {months.map(({ month, hours }) => {
            const paid =
              e.payBasis === "Hourly"
                ? hours
                : Math.max(0, hours - TEACHING_LOAD)
            return (
              <TableRow key={month}>
                <TableCell className="font-medium">
                  {monthName(month)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {hours} h
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {paid && e.rate ? formatMoney(paid * e.rate) : "—"}
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </Card>
  )
}
