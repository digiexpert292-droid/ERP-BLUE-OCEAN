import { Users } from "lucide-react"
import { EmptyState } from "@/components/shared/empty-state"
import type { OwnStudent } from "@/server/modules/students/own"

/** Shown when no child is linked to the parent's login yet. */
export function NoChildren() {
  return (
    <EmptyState
      icon={Users}
      title="No children linked"
      description="Ask the front desk to link your children and turn on parent portal access."
    />
  )
}

/** A child's name, student ID and current batch above their section. */
export function ChildHeading({ child }: { child: OwnStudent }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
      <h2 className="text-lg font-semibold">{child.name}</h2>
      <span className="font-mono text-xs text-muted-foreground">
        {child.studentNo}
      </span>
      <span className="w-full text-sm text-muted-foreground sm:w-auto">
        {child.batch
          ? `${child.batch.programme} · ${child.batch.code} · ${child.batch.intake} intake`
          : "Not enrolled in a batch yet"}
      </span>
    </div>
  )
}
