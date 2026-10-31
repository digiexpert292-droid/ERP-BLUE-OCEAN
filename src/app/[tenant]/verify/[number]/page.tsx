import type { Metadata } from "next"
import { Suspense } from "react"
import Link from "next/link"
import { BadgeCheck, CircleAlert, CircleX } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { VerifyForm } from "@/components/certificates/verify-form"
import { certificateByNumber, certificates } from "@/lib/mock/exams"
import { formatDate } from "@/lib/time"
import { cn } from "@/lib/utils"
import { TenantText } from "@/components/layout/tenant-provider"

export function generateStaticParams() {
  return certificates.map((c) => ({ number: c.number }))
}

export async function generateMetadata({
  params,
}: PageProps<"/[tenant]/verify/[number]">): Promise<Metadata> {
  const { number } = await params
  return { title: decodeURIComponent(number) }
}

async function Result({ params }: { params: Promise<{ number: string }> }) {
  const { number } = await params
  const raw = decodeURIComponent(number)
  const c = certificateByNumber(raw)

  if (!c) {
    return (
      <Card>
        <CardContent className="grid gap-5">
          <div className="flex items-start gap-3">
            <CircleAlert className="mt-0.5 size-6 shrink-0 text-warning" />
            <div>
              <h1 className="text-xl font-semibold">No certificate found</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                We have no certificate numbered{" "}
                <span className="font-mono">{raw}</span>. Check the number, or
                contact <TenantText field="supportEmail" />.
              </p>
            </div>
          </div>
          <VerifyForm initial={raw} />
        </CardContent>
      </Card>
    )
  }

  const valid = c.status === "Valid"
  const Icon = valid ? BadgeCheck : CircleX
  return (
    <Card className="gap-0 overflow-hidden py-0">
      <div
        className={cn(
          "flex items-center gap-3 p-5 text-white",
          valid ? "bg-success" : "bg-destructive",
        )}
      >
        <Icon className="size-8 shrink-0" />
        <div>
          <h1 className="text-xl font-semibold">
            {valid
              ? "Genuine certificate"
              : c.status === "Replaced"
                ? "Replaced certificate"
                : "Cancelled certificate"}
          </h1>
          <p className="text-sm text-white/85">
            {valid ? (
              <>
                Issued by <TenantText field="legalName" />.
              </>
            ) : c.status === "Replaced" ? (
              "This copy was replaced by a corrected one."
            ) : (
              "This certificate is no longer valid."
            )}
          </p>
        </div>
      </div>
      <CardContent className="grid gap-4 p-5">
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          {[
            [
              "Certificate no.",
              <span key="n" className="font-mono">
                {c.number}
              </span>,
            ],
            ["Awarded to", c.studentName],
            ["Student ID", c.studentId],
            ["Qualification", c.course],
            ...(c.award ? [["Overall grade", c.award]] : []),
            [
              "Issued on",
              formatDate(c.issued, {
                day: "numeric",
                month: "long",
                year: "numeric",
              }),
            ],
          ].map(([label, value]) => (
            <div key={String(label)}>
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="font-medium">{value}</dd>
            </div>
          ))}
        </dl>
        {c.replacedBy && (
          <p className="rounded-lg bg-muted p-3 text-sm">
            Current certificate:{" "}
            <Link
              href={`/verify/${c.replacedBy}`}
              className="font-mono text-ocean-600 hover:underline dark:text-wave-400"
            >
              {c.replacedBy}
            </Link>
          </p>
        )}
        {c.status === "Cancelled" && (
          <p className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
            Cancelled by the institute. Contact{" "}
            <TenantText field="supportEmail" /> for details.
          </p>
        )}
        <div className="border-t pt-4">
          <p className="mb-2 text-xs text-muted-foreground">Check another</p>
          <VerifyForm />
        </div>
      </CardContent>
    </Card>
  )
}

export default function VerifyNumberPage({
  params,
}: PageProps<"/[tenant]/verify/[number]">) {
  return (
    <Suspense fallback={<Skeleton className="h-80 w-full rounded-xl" />}>
      <Result params={params} />
    </Suspense>
  )
}
