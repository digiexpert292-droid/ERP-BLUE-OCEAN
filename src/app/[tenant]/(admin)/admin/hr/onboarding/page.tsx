import type { Metadata } from "next"
import { ComingLater } from "@/components/hr/coming-later"

export const metadata: Metadata = { title: "Onboarding" }

export default function OnboardingPage() {
  return (
    <ComingLater title="Onboarding" description="Checklists for new hires." />
  )
}
