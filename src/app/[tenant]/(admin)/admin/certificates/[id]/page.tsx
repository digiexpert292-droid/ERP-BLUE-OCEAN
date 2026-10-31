import type { Metadata } from "next"
import { Suspense } from "react"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Card, CardContent } from "@/components/ui/card"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { InfoList, SectionTitle } from "@/components/shared/info-list"
import { BackButton } from "@/components/shared/profile-header"
import { PrintButton } from "@/components/shared/print-button"
import { CertificateView } from "@/components/exams/documents"
import { CertificateActions } from "@/components/certificates/register"
import {
  certificateByNumber,
  certificates,
  nextCertificateNumber,
  templateById,
  verifyUrl,
} from "@/lib/mock/exams"
import { studentById } from "@/lib/mock/people"
import { formatDate } from "@/lib/time"
import { getTenant } from "@/lib/tenant-server"

export function generateStaticParams() {
  return certificates.map((c) => ({ id: c.number }))
}

export async function generateMetadata({
  params,
}: PageProps<"/[tenant]/admin/certificates/[id]">): Promise<Metadata> {
  const { id } = await params
  return { title: `Certificate ${id}` }
}

const link = "text-ocean-600 hover:underline dark:text-wave-400"

async function Content({
  params,
}: {
  params: Promise<{ id: string; tenant: string }>
}) {
  const { id } = await params
  const tenant = await getTenant(params)
  const c = certificateByNumber(id)
  if (!c) notFound()
  const t = templateById(c.templateId)!
  const current = studentById(c.studentId)
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <BackButton href="/admin/certificates" label="Register" />
        <div className="flex flex-wrap gap-2">
          <PrintButton targetId="certificate" label="Print" />
          <CertificateActions
            number={c.number}
            initial={c.status}
            nextNumber={nextCertificateNumber()}
          />
        </div>
      </div>
      <div className="grid gap-6 xl:grid-cols-[1fr_300px]">
        <div id="certificate">
          <CertificateView
            template={t}
            data={c}
            cancelled={c.status !== "Valid"}
          />
        </div>
        <Card className="h-fit">
          <CardContent>
            <SectionTitle title="Record" />
            <InfoList
              columns={1}
              items={[
                {
                  label: "Number",
                  value: <span className="font-mono">{c.number}</span>,
                },
                { label: "Template", value: t.name },
                {
                  label: "Student",
                  value: current ? (
                    <Link
                      href={`/admin/students/${c.studentId}`}
                      className={link}
                    >
                      {c.studentName} · {c.studentId}
                    </Link>
                  ) : (
                    `${c.studentName} · ${c.studentId} (alumni)`
                  ),
                },
                { label: "Course", value: c.course },
                { label: "Batch", value: c.batch },
                { label: "Award", value: c.award },
                {
                  label: "Issued",
                  value: `${formatDate(c.issued)} by ${c.issuedBy}`,
                },
                { label: "Reason", value: c.cancelReason },
                {
                  label: "Replaced by",
                  value: c.replacedBy && (
                    <Link
                      href={`/admin/certificates/${c.replacedBy}`}
                      className={link}
                    >
                      {c.replacedBy}
                    </Link>
                  ),
                },
                {
                  label: "Replaces",
                  value: c.replaces && (
                    <Link
                      href={`/admin/certificates/${c.replaces}`}
                      className={link}
                    >
                      {c.replaces}
                    </Link>
                  ),
                },
                {
                  label: "QR link",
                  value: (
                    <span className="text-xs break-all">
                      {verifyUrl(tenant.settings.portalUrl, c.number)}
                    </span>
                  ),
                },
              ].filter((i) => i.value)}
            />
          </CardContent>
        </Card>
      </div>
    </>
  )
}

export default function CertificatePage({
  params,
}: PageProps<"/[tenant]/admin/certificates/[id]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Content params={params} />
    </Suspense>
  )
}
