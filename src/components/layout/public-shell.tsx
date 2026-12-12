import Link from "next/link"
import { Button } from "@/components/ui/button"
import { ThemeToggle } from "@/components/layout/theme-toggle"
import { TenantLogo, TenantText } from "@/components/layout/tenant-provider"

/** Frame for public pages on an institute's address (catalogue, online application). */
export function PublicShell({
  home,
  actions,
  children,
}: {
  home: string
  actions?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div className="flex min-h-svh flex-col bg-muted/40">
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b bg-background/90 px-4 py-3 backdrop-blur sm:px-6">
        <Link href={home} className="flex items-center gap-2.5">
          <TenantLogo size={32} className="size-8 rounded-md object-contain" />
          <span className="font-display text-sm font-bold tracking-wide">
            <TenantText field="wordmark" />
          </span>
        </Link>
        <div className="ms-auto flex items-center gap-2">
          <ThemeToggle />
          {actions}
          <Button
            variant="ghost"
            nativeButton={false}
            render={<Link href="/login" />}
          >
            Sign in
          </Button>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        {children}
      </main>
      <footer className="p-4 text-center text-xs text-muted-foreground">
        <TenantText field="legalName" /> · <TenantText field="address" />
      </footer>
    </div>
  )
}
