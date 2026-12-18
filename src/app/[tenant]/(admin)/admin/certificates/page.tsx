import type { Metadata } from "next"
import Link from "next/link"
import { Award, Ban, FilePlus2, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { RegisterTable } from "@/components/certificates/register"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import { certificateRegister } from "@/server/modules/certificates/register"

export const metadata: Metadata = { title: "Certificate register" }

async function Register() {
  const { rows, templates } = await certificateRegister(await getContext())
  const count = (s: string) => rows.filter((c) => c.status === s).length
  return (
    <>
      <div className="mb-4 grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Valid"
          value={String(count("Valid"))}
          icon={Award}
          tone="success"
        />
        <StatCard
          label="Re-issued"
          value={String(count("Replaced"))}
          icon={RefreshCw}
          tone="ocean"
        />
        <StatCard
          label="Cancelled"
          value={String(count("Cancelled"))}
          icon={Ban}
          tone="danger"
        />
      </div>
      <Card className="gap-0 py-0">
        <CardContent className="p-4">
          <RegisterTable data={rows} templates={templates} />
        </CardContent>
      </Card>
    </>
  )
}

/** "Issue certificates", for roles that may issue them. */
async function IssueAction() {
  if (!(await canDo(await getContext(), "certificates", "full"))) return null
  return (
    <Button
      nativeButton={false}
      render={<Link href="/admin/certificates/issue" />}
    >
      <FilePlus2 /> Issue certificates
    </Button>
  )
}

export default function CertificatesPage() {
  return (
    <>
      <PageHeader
        title="Certificate register"
        description="Every certificate issued, with its number and QR check. Cancel or re-issue from a certificate's page."
        actions={
          <Suspense fallback={null}>
            <IssueAction />
          </Suspense>
        }
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Register />
      </Suspense>
    </>
  )
}
