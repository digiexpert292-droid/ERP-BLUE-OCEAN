"use client"

import { useTenant } from "@/components/layout/tenant-provider"
import { QrCode } from "@/components/shared/qr-code"
import { verifyUrl } from "@/lib/exam-rules"

// Kept apart from the tenant provider so the QR library only loads on pages
// that print certificates.

/** QR code linking to this institute's certificate check page. */
export function VerifyQr({
  number,
  className,
}: {
  number: string
  className?: string
}) {
  const { settings } = useTenant()
  return (
    <QrCode
      value={verifyUrl(settings.portalUrl, number)}
      className={className}
    />
  )
}
