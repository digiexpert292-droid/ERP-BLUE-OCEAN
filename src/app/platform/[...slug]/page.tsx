import { Suspense } from "react"
import { ComingSoon } from "@/components/shared/coming-soon"
import { portalSlugs } from "@/lib/navigation"

export function generateStaticParams() {
  return portalSlugs("platform")
}

// Every menu link without a finished screen lands here until its task is built.
export default function Page() {
  return (
    <Suspense>
      <ComingSoon portal="platform" />
    </Suspense>
  )
}
