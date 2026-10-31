import type { Metadata } from "next"
import { BrandLogo } from "@/components/shared/brand-logo"
import { ThemeToggle } from "@/components/layout/theme-toggle"
import { TenantText } from "@/components/layout/tenant-provider"

export const metadata: Metadata = {
  title: {
    default: "Verify a certificate",
    template: "%s · Certificate check",
  },
  robots: { index: false },
}

// Public: anyone scanning a certificate's QR code lands here, signed in or not.
export default function VerifyLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex min-h-svh flex-col bg-muted/40">
      <header className="flex items-center justify-between border-b bg-background p-4 sm:px-6">
        <BrandLogo />
        <ThemeToggle />
      </header>
      <main className="flex flex-1 items-start justify-center px-4 py-10 sm:py-16">
        <div className="w-full max-w-lg">{children}</div>
      </main>
      <footer className="p-4 text-center text-xs text-muted-foreground">
        <TenantText field="legalName" /> · <TenantText field="address" /> ·{" "}
        <TenantText field="websiteHost" />
      </footer>
    </div>
  )
}
