import Link from "next/link"
import { Lock } from "lucide-react"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/shared/empty-state"

/** Shown instead of a page whose module the institute has not bought. */
export function LockedModule({
  moduleName,
  homeHref,
}: {
  moduleName: string
  homeHref: string
}) {
  return (
    <EmptyState
      icon={Lock}
      title={`${moduleName} is not in your plan`}
      description="Ask your institute admin, or see plans."
      action={
        <Button nativeButton={false} render={<Link href={homeHref} />}>
          Back to dashboard
        </Button>
      }
    />
  )
}
