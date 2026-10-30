"use client"

import { Button } from "@/components/ui/button"
import { StatusPage } from "@/components/shared/status-page"

export default function Error({
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <StatusPage
      code="500"
      title="Something went wrong"
      description="An unexpected error occurred. Please try again; if it keeps happening, contact support."
      actions={<Button onClick={reset}>Try again</Button>}
    />
  )
}
