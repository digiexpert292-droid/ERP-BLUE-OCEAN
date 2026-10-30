import type { Metadata } from "next"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { StatusPage } from "@/components/shared/status-page"

export const metadata: Metadata = { title: "Access denied" }

// Shown when a user opens a screen their role or permissions do not allow (Step 2 wires this up).
export default function Forbidden() {
  return (
    <StatusPage
      code="403"
      title="You don't have access to this page"
      description="Your role or permissions do not include this screen. Ask an administrator if you need access."
      actions={
        <Button nativeButton={false} render={<Link href="/login" />}>
          Back to sign-in
        </Button>
      }
    />
  )
}
