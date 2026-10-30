import type { Metadata } from "next"
import Link from "next/link"
import { Award, Ban, FilePlus2, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { RegisterTable } from "@/components/certificates/register"
import {
  certificateTemplates,
  certificates,
  templateById,
} from "@/lib/mock/exams"

export const metadata: Metadata = { title: "Certificate register" }

export default function CertificatesPage() {
  const count = (s: string) => certificates.filter((c) => c.status === s).length
  return (
    <>
      <PageHeader
        title="Certificate register"
        description="Every certificate issued, with its number and QR check. Cancel or re-issue from a certificate's page."
        actions={
          <Button
            nativeButton={false}
            render={<Link href="/admin/certificates/issue" />}
          >
            <FilePlus2 /> Issue certificates
          </Button>
        }
      />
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
          <RegisterTable
            data={certificates.map((c) => ({
              number: c.number,
              studentId: c.studentId,
              studentName: c.studentName,
              template: templateById(c.templateId)!.name,
              course: c.course,
              batch: c.batch,
              award: c.award,
              issued: c.issued,
              status: c.status,
            }))}
            templates={certificateTemplates.map((t) => t.name)}
          />
        </CardContent>
      </Card>
    </>
  )
}
