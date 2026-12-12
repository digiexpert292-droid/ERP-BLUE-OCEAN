import type { Metadata } from "next"
import { ComingLater } from "@/components/hr/coming-later"

export const metadata: Metadata = { title: "Appraisals" }

export default function AppraisalsPage() {
  return (
    <ComingLater
      title="Appraisals"
      description="Yearly reviews for staff and trainers."
    />
  )
}
