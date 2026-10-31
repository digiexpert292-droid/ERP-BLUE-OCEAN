import { ExternalLink } from "lucide-react"
import { plans } from "@/lib/modules"
import { subdomainFor, tenants } from "@/lib/mock/tenants"
import { DEFAULT_TENANT } from "@/lib/tenancy"

const typeLabel = {
  academy: "Academy",
  school: "School",
  college: "College",
  coaching: "Coaching",
  corporate: "Corporate",
} as const

/** Links to the other sample institutes (each on its own sub-domain in dev). */
export function DemoInstitutes({ current }: { current: string }) {
  const others = tenants.filter((t) => t.slug !== current)
  return (
    <div className="mt-4 rounded-xl border border-dashed p-4">
      <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        Demo institutes
      </p>
      <ul className="mt-3 grid gap-2">
        {others.map((t) => {
          const host =
            t.slug === DEFAULT_TENANT
              ? "localhost:3000"
              : `${subdomainFor(t.slug)}.localhost:3000`
          return (
            <li key={t.slug}>
              <a
                href={`http://${host}/login`}
                className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm hover:bg-accent/50"
              >
                <span className="min-w-0">
                  <span className="block truncate font-medium">
                    {t.branding.displayName}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {typeLabel[t.type]} ·{" "}
                    {plans.find((p) => p.id === t.planId)!.name} plan ·{" "}
                    {t.campuses.length} campus
                    {t.campuses.length > 1 ? "es" : ""}
                  </span>
                </span>
                <ExternalLink className="size-4 shrink-0 text-muted-foreground" />
              </a>
            </li>
          )
        })}
      </ul>
      <p className="mt-3 text-xs text-muted-foreground">
        Opens the same system as another institute, with its own name, plan and
        modules.
      </p>
    </div>
  )
}
