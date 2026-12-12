import type { Metadata } from "next"
import { Suspense } from "react"
import { LockedModule } from "@/components/shared/locked-module"
import { moduleName, type ModuleId } from "@/lib/modules"
import { homeForRole } from "@/lib/session"
import { getSignedIn } from "@/server/auth/viewer"

// Shown in place of any page whose module is switched off; the proxy rewrites
// to it, so the locked page itself never renders.

export const metadata: Metadata = { title: "Not in your plan" }

async function Locked({ params }: { params: Promise<{ module: string }> }) {
  const { module } = await params
  const viewer = await getSignedIn()
  return (
    <LockedModule
      moduleName={moduleName(module as ModuleId)}
      homeHref={viewer ? homeForRole(viewer.role) : "/login"}
    />
  )
}

export default function LockedPage({
  params,
}: {
  params: Promise<{ tenant: string; module: string }>
}) {
  return (
    <main className="mx-auto grid min-h-svh max-w-xl place-items-center p-4">
      <Suspense>
        <Locked params={params} />
      </Suspense>
    </main>
  )
}
