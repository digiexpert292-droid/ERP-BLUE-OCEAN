"use client"

import { createContext, useContext } from "react"
import Image from "next/image"
import { QrCode } from "@/components/shared/qr-code"
import { verifyUrl } from "@/lib/exam-rules"
import { PRODUCT } from "@/lib/product"
import type { ClientTenant } from "@/lib/tenancy"

// The current institute for client components. Set once in the `[tenant]` layout;
// pages outside an institute (404, error) fall back to the product's own name.

const TenantContext = createContext<ClientTenant | null>(null)

export function TenantProvider({
  tenant,
  children,
}: {
  tenant: ClientTenant
  children: React.ReactNode
}) {
  return <TenantContext value={tenant}>{children}</TenantContext>
}

export function useTenant(): ClientTenant {
  const t = useContext(TenantContext)
  if (!t) throw new Error("useTenant() used outside an institute")
  return t
}

export function useOptionalTenant(): ClientTenant | null {
  return useContext(TenantContext)
}

type TextField =
  | "displayName"
  | "wordmark"
  | "tagline"
  | "subline"
  | "legalName"
  | "supportEmail"
  | "website"
  | "websiteHost"
  | "address"
  | "phone"
  | "bankTitle"
  | "bankName"
  | "iban"

function pick(t: ClientTenant | null, field: TextField): string {
  if (!t)
    return field === "wordmark"
      ? PRODUCT.wordmark
      : field === "tagline"
        ? PRODUCT.tagline
        : field === "displayName" || field === "legalName"
          ? PRODUCT.name
          : ""
  const b = t.branding
  const s = t.settings
  return {
    displayName: b.displayName,
    wordmark: b.wordmark,
    tagline: b.tagline,
    subline: b.subline,
    legalName: b.legalName,
    supportEmail: s.supportEmail,
    website: s.website,
    websiteHost: s.website.replace(/^https?:\/\//, ""),
    address: s.address,
    phone: s.phone,
    bankTitle: s.bank?.title ?? b.legalName,
    bankName: s.bank?.bank ?? "",
    iban: s.bank?.iban ?? "",
  }[field]
}

/** One piece of the institute's name or contact details, as plain text. */
export function TenantText({ field }: { field: TextField }) {
  return <>{pick(useOptionalTenant(), field)}</>
}

/** The institute's logo (product logo outside an institute). */
export function TenantLogo({
  className,
  size = 40,
  alt,
  priority,
}: {
  className?: string
  size?: number
  alt?: string
  priority?: boolean
}) {
  const t = useOptionalTenant()
  return (
    <Image
      src={t?.branding.logo ?? PRODUCT.icon}
      alt={alt ?? t?.branding.legalName ?? PRODUCT.name}
      width={size}
      height={size}
      priority={priority}
      className={className}
    />
  )
}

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
