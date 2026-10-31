import type { Metadata } from "next"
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
import { SectionTitle } from "@/components/shared/info-list"
import { PageHeader } from "@/components/shared/page-header"
import { StatusBadge } from "@/components/shared/status-badge"
import { PlansEditor, type PlanUsage } from "@/components/platform/plans-editor"
import { addOns, coupons, statsFor } from "@/lib/mock/platform"
import { tenants } from "@/lib/mock/tenants"
import { moduleDefs, plans } from "@/lib/modules"

export const metadata: Metadata = { title: "Plans & pricing" }

export default function PlansPage() {
  const usage = Object.fromEntries(
    plans.map((p) => {
      const on = tenants.filter((t) => t.planId === p.id)
      return [
        p.id,
        {
          institutes: on.length,
          mrr: on.reduce((sum, t) => sum + (statsFor(t.slug)?.mrr ?? 0), 0),
        },
      ]
    }),
  ) as PlanUsage

  return (
    <>
      <PageHeader
        title="Plans & pricing"
        description="What each plan costs and includes. Institutes pay per active student, never below the plan minimum."
      />
      <PlansEditor usage={usage} />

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

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardContent>
            <SectionTitle
              title="Add-ons"
              description="Any plan, billed monthly."
            />
            <ul className="divide-y">
              {addOns.map((a) => (
                <li
                  key={a.id}
                  className="flex flex-wrap gap-x-3 py-2.5 text-sm"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{a.name}</span>
                    <span className="block text-xs text-muted-foreground">
                      {a.note}
                    </span>
                  </span>
                  <span className="tabular-nums">{a.price}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <SectionTitle
              title="Coupons"
              description="Discounts on the plan price for new institutes."
            />
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Code</TableHead>
                    <TableHead>Off</TableHead>
                    <TableHead>Months</TableHead>
                    <TableHead>Uses</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {coupons.map((c) => (
                    <TableRow key={c.code}>
                      <TableCell className="font-mono text-xs">
                        {c.code}
                      </TableCell>
                      <TableCell>{c.percentOff}%</TableCell>
                      <TableCell>{c.months}</TableCell>
                      <TableCell className="tabular-nums">
                        {c.uses} / {c.maxUses}
                      </TableCell>
                      <TableCell>
                        <StatusBadge
                          status={c.active ? "Active" : "Ended"}
                          tone={c.active ? "success" : "neutral"}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  )
}
