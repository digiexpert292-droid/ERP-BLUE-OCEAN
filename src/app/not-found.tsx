import Link from "next/link"
import { Button } from "@/components/ui/button"
import { StatusPage } from "@/components/shared/status-page"

export default function NotFound() {
  return (
    <StatusPage
      code="404"
      title="Page not found"
      description="The page you are looking for does not exist or has been moved."
      actions={
        <Button nativeButton={false} render={<Link href="/login" />}>
          Go to sign-in
        </Button>
      }
    />
  )
}
