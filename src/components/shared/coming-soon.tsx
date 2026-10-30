"use client"

import Link from "next/link"
import { notFound, usePathname } from "next/navigation"
import { Construction } from "lucide-react"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import {
  findActiveHref,
  findNavTrail,
  portalMeta,
  type Portal,
} from "@/lib/navigation"

export function ComingSoon({ portal }: { portal: Portal }) {
  const pathname = usePathname()
  const page = findNavTrail(portal, pathname).at(-1)
  const home = portalMeta[portal].home
  // Only exact menu URLs get a placeholder; anything else is a real 404.
  if (!page || findActiveHref(portal, pathname) !== pathname) notFound()

  return (
    <>
      <PageHeader title={page.title} />
      <EmptyState
        icon={Construction}
        title="This screen is on the build plan"
        description="The menu and layout are ready. This screen gets built in its own step — see docs/PROGRESS.md."
        action={
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href={home} />}
          >
            Back to dashboard
          </Button>
        }
      />
    </>
  )
}
