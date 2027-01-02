import type { Metadata } from "next"
import { Award, CheckCircle2, XCircle } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { EmptyState } from "@/components/shared/empty-state"
import { SectionTitle } from "@/components/shared/info-list"
import { PageHeader } from "@/components/shared/page-header"
import { StatusBadge } from "@/components/shared/status-badge"
import { CertificateDialog } from "@/components/certificates/certificate-dialog"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { getContext } from "@/server/context/context"
import { myCertificates } from "@/server/modules/certificates/register"
import { formatDate } from "@/lib/time"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Certificates" }

async function Content() {
  const courses = await myCertificates(await getContext())
  if (!courses.length)
    return (
      <EmptyState
        icon={Award}
        title="No certificates yet"
        description="Your certificates appear here once they are issued."
      />
    )
  const mine = courses.flatMap((c) => c.certificates)
  return (
    <>
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="grid content-start gap-3">
          {mine.length ? (
            mine.map((c) => {
              const t = c.template
              return (
                <Card key={c.number}>
                  <CardContent className="flex flex-wrap items-center gap-4">
                    <span className="grid size-11 place-items-center rounded-xl bg-wave-100 text-navy-700 dark:bg-wave-400/15 dark:text-wave-400">
                      <Award className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{t.heading}</p>
                      <p className="text-sm text-muted-foreground">
                        {c.course} · issued {formatDate(c.issued)}
                      </p>
                      <p className="font-mono text-xs text-muted-foreground">
                        {c.number}
                      </p>
                    </div>
                    <CertificateDialog template={t} data={c.data} />
                  </CardContent>
                </Card>
              )
            })
          ) : (
            <EmptyState
              icon={Award}
              title="No certificates yet"
              description="Your qualification certificate appears here once every unit is passed and your fees are cleared."
            />
          )}
        </div>
        <div className="grid content-start gap-4">
          {courses
            .filter((c) => c.checks.length)
            .map((me) => (
              <Card key={me.course} className="h-fit">
                <CardContent>
                  <SectionTitle
                    title="Qualification certificate"
                    description={me.course}
                  />
                  <ul className="grid gap-3 text-sm">
                    {me.checks.map(({ label, check }) => (
                      <li key={label} className="flex items-start gap-2">
                        {check.ok ? (
                          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                        ) : (
                          <XCircle className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                        )}
                        <span>
                          <span className="font-medium">{label}</span>
                          <span
                            className={cn(
                              "block text-xs",
                              check.ok
                                ? "text-muted-foreground"
                                : "text-warning",
                            )}
                          >
                            {check.detail}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-4">
                    <StatusBadge
                      status={me.ready ? "Ready to issue" : "In progress"}
                      tone={me.ready ? "success" : "info"}
                    />
                  </div>
                </CardContent>
              </Card>
            ))}
        </div>
      </div>
    </>
  )
}

export default function StudentCertificatesPage() {
  return (
    <>
      <PageHeader
        title="Certificates"
        description="Download your certificates. Each one has a QR code anyone can scan to check it."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Content />
      </Suspense>
    </>
  )
}
