import type { Metadata } from "next"
import { Suspense } from "react"
import { Check, Minus } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { SectionTitle } from "@/components/shared/info-list"
import { PageHeader } from "@/components/shared/page-header"
import { StatusBadge } from "@/components/shared/status-badge"
import { moduleDefs } from "@/lib/modules"
import { formatMoney } from "@/lib/format"
import { listPlans } from "@/server/platform/platform"

export const metadata: Metadata = { title: "Plans & pricing" }

async function Plans() {
  const plans = await listPlans()
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {plans.map((p) => (
          <Card key={p.id} className="gap-0 p-5">
            <div className="flex items-start justify-between gap-2">
              <p className="font-semibold">{p.name}</p>
              {!p.active && <StatusBadge status="Not sold" tone="neutral" />}
            </div>
            <p className="mt-2 text-2xl font-semibold tabular-nums">
              {formatMoney(p.pricePerStudent)}
              <span className="text-sm font-normal text-muted-foreground">
                {" "}
                / student / month
              </span>
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Minimum {formatMoney(p.minimum)} a month · {p.modules.length}{" "}
              modules
            </p>
            <p className="mt-3 text-sm">
              {p.institutes} institute{p.institutes === 1 ? "" : "s"} on this
              plan
            </p>
          </Card>
        ))}
      </div>
      <Card className="mt-6">
        <CardContent>
          <SectionTitle
            title="Modules by plan"
            description="Anything outside a plan can be sold as an add-on."
          />
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Module</TableHead>
                  {plans.map((p) => (
                    <TableHead key={p.id} className="text-center">
                      {p.name}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {moduleDefs
                  .filter((m) => m.status !== "planned")
                  .map((m) => (
                    <TableRow key={m.id}>
                      <TableCell>
                        <span className="font-medium">{m.name}</span>
                        <span className="block text-xs text-muted-foreground">
                          {m.category}
                        </span>
                      </TableCell>
                      {plans.map((p) => (
                        <TableCell key={p.id} className="text-center">
                          {p.modules.includes(m.id) ? (
                            <Check
                              className="mx-auto size-4 text-success"
                              aria-label="Included"
                            />
                          ) : (
                            <Minus
                              className="mx-auto size-4 text-muted-foreground/50"
                              aria-label="Not included"
                            />
                          )}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </>
  )
}

export default function PlansPage() {
  return (
    <>
      <PageHeader
        title="Plans & pricing"
        description="What each plan costs and includes. Institutes pay per active student, never below the plan minimum. Billing is not set up yet."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Plans />
      </Suspense>
    </>
  )
}
