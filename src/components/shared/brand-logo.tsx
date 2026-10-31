import { cn } from "@/lib/utils"
import { TenantLogo, TenantText } from "@/components/layout/tenant-provider"

type BrandLogoProps = {
  className?: string
  /** Show the institute's wordmark next to the crest. */
  withText?: boolean
  /** Use light text, for dark backgrounds such as the sidebar. */
  inverted?: boolean
}

export function BrandLogo({
  className,
  withText = true,
  inverted,
}: BrandLogoProps) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <TenantLogo
        size={40}
        priority
        className="size-10 shrink-0 rounded-md bg-white object-contain p-0.5"
      />
      {withText && (
        <div className="leading-tight">
          <p
            className={cn(
              "font-display text-[15px] font-bold tracking-wide",
              inverted ? "text-white" : "text-navy-900 dark:text-white",
            )}
          >
            <TenantText field="wordmark" />
          </p>
          <p
            className={cn(
              "text-[10px] font-medium tracking-[0.2em] uppercase",
              inverted ? "text-wave-400" : "text-ocean-500 dark:text-wave-400",
            )}
          >
            <TenantText field="tagline" />
          </p>
        </div>
      )}
    </div>
  )
}
