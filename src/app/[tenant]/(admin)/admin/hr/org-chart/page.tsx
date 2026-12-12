import type { Metadata } from "next"
import { Suspense } from "react"
import Link from "next/link"
import { Card, CardContent } from "@/components/ui/card"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { SectionTitle } from "@/components/shared/info-list"
import { getContext } from "@/server/context/context"
import { hrPeople } from "@/server/modules/hr/people"

export const metadata: Metadata = { title: "Org chart" }

async function Chart() {
  const ctx = await getContext()
  const people = await hrPeople(ctx)
  const groups = Object.entries(Object.groupBy(people, (p) => p.department))
    .map(([department, list]) => ({ department, list: list ?? [] }))
    .sort((a, b) => b.list.length - a.list.length)
  if (!groups.length)
    return (
      <EmptyState
        title="No one on HR yet"
        description="Staff and trainers with a login appear here, grouped by department."
      />
    )
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {groups.map((g) => (
        <Card key={g.department}>
          <CardContent>
            <SectionTitle
              title={g.department}
              description={`${g.list.length} ${g.list.length === 1 ? "person" : "people"}`}
            />
            <ul className="grid gap-2">
              {g.list.map((p) => (
                <li
                  key={p.id}
                  className="rounded-md border bg-card px-3 py-2 text-sm shadow-xs"
                >
                  <Link href={p.href} className="font-medium hover:underline">
                    {p.name}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    {p.designation}
                  </p>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

export default function OrgChartPage() {
  return (
    <>
      <PageHeader
        title="Org chart"
        description="Everyone on HR, grouped by department."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Chart />
      </Suspense>
    </>
  )
}
