import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { StatusPage } from "@/components/shared/status-page"
import { homeForRole } from "@/lib/session"
import { getSignedIn } from "@/server/auth/viewer"

export const metadata: Metadata = { title: "Access denied" }

// Shown when someone opens a screen their role or personal access does not
// allow (a guard calls forbidden()).
export default function Forbidden() {
  return (
    <StatusPage
      code="403"
      title="You don't have access to this page"
      description="Your role or permissions do not include this screen. Ask an administrator if you need access."
      actions={
        <Suspense fallback={null}>
          <HomeButton />
        </Suspense>
      }
    />
  )
}

async function HomeButton() {
  const viewer = await getSignedIn()
  const home = viewer ? homeForRole(viewer.role) : "/login"
  return (
    <Button nativeButton={false} render={<Link href={home} />}>
      {viewer ? "Go to my home" : "Back to sign-in"}
    </Button>
  )
}
