import type { Metadata } from "next"
import { Suspense } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { StatusBadge, type StatusTone } from "@/components/shared/status-badge"
import { moduleDefs, type ModuleDef } from "@/lib/modules"
import { listPlans, moduleUse } from "@/server/platform/platform"

export const metadata: Metadata = { title: "Modules" }

const statusTone: Record<ModuleDef["status"], StatusTone> = {
  stable: "success",
  beta: "info",
  planned: "neutral",
}

const nameOf = (id: string) => moduleDefs.find((m) => m.id === id)?.name ?? id

const categories = [...new Set(moduleDefs.map((m) => m.category))]

async function Modules() {
  const [plans, use] = await Promise.all([listPlans(), moduleUse()])
  return (
    <div className="grid gap-6">
      {categories.map((category) => (
        <section key={category}>
          <h2 className="mb-3 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            {category}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {moduleDefs
              .filter((m) => m.category === category)
              .map((m) => {
                const inPlans = plans.filter((p) => p.modules.includes(m.id))
                const using = use.get(m.id) ?? 0
                return (
                  <Card key={m.id} className="gap-0 p-5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold">{m.name}</p>
                      <StatusBadge
                        status={
                          m.status === "planned"
                            ? "Planned"
                            : m.status === "beta"
                              ? "Beta"
                              : "Stable"
                        }
                        tone={statusTone[m.status]}
                      />
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {m.description}
                    </p>
                    <CardContent className="mt-4 grid gap-1 px-0 text-xs">
                      <p>
                        <span className="text-muted-foreground">Needs: </span>
                        {m.dependsOn.length
                          ? m.dependsOn.map(nameOf).join(", ")
                          : "—"}
                      </p>
                      <p>
                        <span className="text-muted-foreground">Plans: </span>
                        {inPlans.length
                          ? inPlans.map((p) => p.name).join(", ")
                          : "Add-on only"}
                      </p>
                      <p>
                        <span className="text-muted-foreground">
                          Institutes using it:{" "}
                        </span>
                        {using}
                      </p>
                    </CardContent>
                  </Card>
                )
              })}
          </div>
        </section>
      ))}
    </div>
  )
}

export default function ModulesPage() {
  return (
    <>
      <PageHeader
        title="Modules"
        description="Everything the product can do, what each part needs, and how many institutes use it."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Modules />
      </Suspense>
    </>
  )
}
