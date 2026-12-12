import { TenantLogo, TenantText } from "@/components/layout/tenant-provider"

// Institute letterhead at the top of printed documents (transcripts, result and
// report cards). No sample data, so client components can use it too.

export function Letterhead({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="flex items-center gap-3 bg-gradient-to-r from-navy-900 to-navy-700 px-5 py-4 text-white">
      <TenantLogo size={40} className="size-10 rounded-lg bg-white p-1" />
      <div className="min-w-0 leading-tight">
        <p className="font-display text-base font-bold tracking-wide">
          <TenantText field="wordmark" />
        </p>
        <p className="text-[10px] tracking-[0.18em] text-wave-400 uppercase">
          <TenantText field="subline" />
        </p>
      </div>
      <div className="ms-auto text-end">
        <p className="text-xs tracking-wider text-white/70 uppercase">
          {title}
        </p>
        <p className="font-mono text-sm font-semibold">{sub}</p>
      </div>
    </div>
  )
}
