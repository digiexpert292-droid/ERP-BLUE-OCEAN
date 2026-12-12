import type { Metadata } from "next"
import { ComingLater } from "@/components/hr/coming-later"

export const metadata: Metadata = { title: "Recruitment" }

export default function RecruitmentPage() {
  return (
    <ComingLater title="Recruitment" description="Job posts and applicants." />
  )
}
