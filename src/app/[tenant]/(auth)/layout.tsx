import { CheckCircle2 } from "lucide-react"
import { BrandLogo } from "@/components/shared/brand-logo"
import { ThemeToggle } from "@/components/layout/theme-toggle"
import { TenantLogo, TenantText } from "@/components/layout/tenant-provider"

const ladder = [
  { level: "3", name: "BTEC National Diploma" },
  { level: "4", name: "HNC" },
  { level: "5", name: "HND" },
  { level: "7", name: "Extended Diploma" },
]

const highlights = [
  "Classes, attendance and timetable in one place",
  "Lessons, assignments, quizzes and results",
  "Fees, receipts and certificates online",
]

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="grid min-h-svh flex-1 lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-gradient-to-br from-navy-950 via-navy-900 to-navy-700 p-10 text-white lg:flex lg:flex-col">
        {/* Soft wave shapes echoing the logo */}
        <div className="pointer-events-none absolute -right-32 -bottom-40 size-[34rem] rounded-full border-[3rem] border-wave-400/10" />
        <div className="pointer-events-none absolute -right-10 -bottom-20 size-[22rem] rounded-full border-[2rem] border-wave-400/15" />

        <div className="flex items-center gap-3">
          <TenantLogo
            size={48}
            className="size-12 rounded-lg bg-white object-contain p-1"
          />
          <div className="leading-tight">
            <p className="font-display text-lg font-bold tracking-wide">
              <TenantText field="wordmark" />
            </p>
            <p className="text-xs tracking-[0.2em] text-wave-400 uppercase">
              <TenantText field="subline" />
            </p>
          </div>
        </div>

        <div className="relative mt-auto max-w-md">
          <p className="text-xs font-semibold tracking-[0.2em] text-wave-400 uppercase">
            <TenantText field="displayName" />
          </p>
          <h2 className="mt-3 text-3xl leading-tight font-semibold">
            One place for every class, learner and qualification.
          </h2>
          <ul className="mt-6 grid gap-3 text-sm text-white/80">
            {highlights.map((h) => (
              <li key={h} className="flex items-center gap-2.5">
                <CheckCircle2 className="size-4 text-wave-400" /> {h}
              </li>
            ))}
          </ul>

          <div className="mt-10 flex items-end gap-2">
            {ladder.map((step, i) => (
              <div key={step.level} className="flex-1">
                <div
                  className="rounded-t-lg bg-white/10 ring-1 ring-white/10 backdrop-blur"
                  style={{ height: `${44 + i * 22}px` }}
                />
                <p className="mt-2 text-xs font-semibold text-wave-400">
                  Level {step.level}
                </p>
                <p className="text-[11px] leading-tight text-white/60">
                  {step.name}
                </p>
              </div>
            ))}
          </div>
        </div>

        <p className="relative mt-10 text-xs text-white/50">
          Pearson BTEC, HNC &amp; HND · Gujranwala
        </p>
      </aside>

      <main className="flex flex-col bg-background">
        <div className="flex items-center justify-between p-4 sm:p-6">
          <BrandLogo className="lg:invisible" />
          <ThemeToggle />
        </div>
        <div className="flex flex-1 items-center justify-center px-4 pb-12 sm:px-6">
          <div className="w-full max-w-sm">{children}</div>
        </div>
      </main>
    </div>
  )
}
