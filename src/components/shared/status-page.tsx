import { BrandLogo } from "@/components/shared/brand-logo"

type StatusPageProps = {
  code: string
  title: string
  description: string
  actions: React.ReactNode
}

/** Full-screen page for 404 / 403 / errors. */
export function StatusPage({
  code,
  title,
  description,
  actions,
}: StatusPageProps) {
  return (
    <main className="grid flex-1 place-items-center bg-muted/40 p-4">
      <div className="max-w-md text-center">
        <BrandLogo className="justify-center" />
        <p className="mt-10 bg-gradient-to-b from-navy-700 to-wave-400 bg-clip-text font-display text-7xl font-bold text-transparent">
          {code}
        </p>
        <h1 className="mt-4 text-2xl font-semibold">{title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{description}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-2">
          {actions}
        </div>
      </div>
    </main>
  )
}
