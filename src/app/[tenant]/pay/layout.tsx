import type { Metadata } from "next"
import { PublicShell } from "@/components/layout/public-shell"
import { feesTenant } from "./fees"

export const metadata: Metadata = {
  title: { default: "Pay fees", template: "%s · Pay fees" },
}

// Public fee payment page reached from an SMS link; no sign-in needed.
export default async function PayLayout({
  children,
  params,
}: LayoutProps<"/[tenant]/pay">) {
  await feesTenant(params)
  return <PublicShell home="/">{children}</PublicShell>
}
