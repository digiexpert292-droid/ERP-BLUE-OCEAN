import type { StatusTone } from "@/components/shared/status-badge"
import { certificateValues, fillTemplate } from "@/lib/exam-rules"
import type {
  CertificateTemplate,
  ExamStatus,
  ExternalStatus,
  ResultStatus,
} from "@/lib/exam-rules"
import { formatDate } from "@/lib/time"
import { cn } from "@/lib/utils"
import { TenantLogo, TenantText } from "@/components/layout/tenant-provider"
import { VerifyQr } from "@/components/shared/verify-qr"

// Tones and the certificate layout; no sample data, so client components can use them.

export const gradeTone: Record<string, StatusTone> = {
  Distinction: "success",
  Merit: "info",
  Pass: "neutral",
  Refer: "danger",
}

export const examTone: Record<ExamStatus, StatusTone> = {
  Scheduled: "info",
  Marking: "warning",
  Submitted: "warning",
  Approved: "success",
  Cancelled: "danger",
}

export const resultTone: Record<ResultStatus, StatusTone> = {
  Draft: "neutral",
  "Pending approval": "warning",
  Returned: "danger",
  Approved: "info",
  Published: "success",
}

export const externalTone: Record<ExternalStatus, StatusTone> = {
  Registered: "neutral",
  Booked: "info",
  Sat: "warning",
  "Result received": "success",
  Cancelled: "danger",
}

const accentStyles = {
  navy: {
    frame: "border-navy-800",
    band: "from-navy-900 via-navy-700 to-navy-900",
    text: "text-navy-800",
  },
  ocean: {
    frame: "border-ocean-600",
    band: "from-ocean-600 via-wave-400 to-ocean-600",
    text: "text-ocean-700",
  },
  gold: {
    frame: "border-amber-600",
    band: "from-amber-700 via-amber-400 to-amber-700",
    text: "text-amber-800",
  },
} as const

/** What a certificate prints (a snapshot taken when it is issued). */
export type CertificateData = {
  number: string
  studentName: string
  studentId: string
  fatherName?: string
  course: string
  programme: string
  award?: string
  credits?: number
  batch: string
  issued: string
}

/** Landscape certificate; the same layout is used in the designer preview. */
export function CertificateView({
  template: t,
  data,
  cancelled,
}: {
  template: CertificateTemplate
  data: CertificateData
  cancelled?: boolean
}) {
  const a = accentStyles[t.accent]
  const values = certificateValues({
    ...data,
    issued: formatDate(data.issued, {
      day: "numeric",
      month: "long",
      year: "numeric",
    }),
  })
  return (
    <div className="certificate @container relative mx-auto aspect-[297/210] w-full max-w-4xl overflow-hidden bg-white text-navy-900 shadow-sm ring-1 ring-black/10">
      <div className={cn("absolute inset-[2.5%] border-[3px]", a.frame)} />
      <div
        className={cn("absolute inset-[3.6%] border", a.frame, "opacity-40")}
      />
      <div
        className={cn(
          "absolute inset-x-0 top-0 h-[2%] bg-gradient-to-r",
          a.band,
        )}
      />
      <div
        className={cn(
          "absolute inset-x-0 bottom-0 h-[2%] bg-gradient-to-r",
          a.band,
        )}
      />
      {cancelled && (
        <div className="absolute inset-0 z-10 grid place-items-center">
          <span className="-rotate-12 rounded-lg border-4 border-red-600 px-6 py-2 text-[6cqw] font-black tracking-widest text-red-600/80 uppercase">
            Cancelled
          </span>
        </div>
      )}
      <div className="relative flex h-full flex-col items-center px-[9%] pt-[6%] pb-[5%] text-center">
        <TenantLogo size={64} className="size-[8cqw] max-h-16 max-w-16" />
        <p className="mt-[1%] font-display text-[2.2cqw] font-bold tracking-[0.2em]">
          <TenantText field="wordmark" />
        </p>
        <p className="text-[1.1cqw] tracking-[0.3em] text-gray-500 uppercase">
          <TenantText field="subline" />
        </p>
        <h2
          className={cn("mt-[3%] font-display text-[4.2cqw] font-bold", a.text)}
        >
          {t.heading}
        </h2>
        <p className="mt-[2%] text-[1.4cqw] tracking-wide text-gray-500 uppercase">
          This is proudly presented to
        </p>
        <p className="mt-[1%] font-display text-[3.6cqw] font-semibold">
          {data.studentName}
        </p>
        <p className="mx-auto mt-[2%] max-w-[80%] text-[1.6cqw] leading-relaxed text-gray-700">
          {fillTemplate(t.body, values)}
        </p>
        <div className="mt-auto flex w-full items-end justify-between gap-[3%]">
          <div className="flex gap-[6cqw]">
            {t.signatories.map((sig) => (
              <div key={sig.name} className="text-center">
                <div className="mb-[0.6cqw] h-[3cqw] w-[16cqw] border-b border-gray-400" />
                <p className="text-[1.3cqw] font-semibold">{sig.name}</p>
                <p className="text-[1.1cqw] text-gray-500">{sig.role}</p>
              </div>
            ))}
          </div>
          <div className="flex items-end gap-[1.5cqw] text-right">
            <div className="text-[1.1cqw] leading-snug text-gray-500">
              <p>
                No.{" "}
                <span className="font-mono font-semibold text-navy-900">
                  {data.number}
                </span>
              </p>
              <p>Issued {values.completion_date}</p>
              {t.showQr && <p>Scan to verify</p>}
            </div>
            {t.showQr && (
              <VerifyQr number={data.number} className="size-[10cqw]" />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
