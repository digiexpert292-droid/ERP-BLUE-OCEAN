import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { IssueCertificates } from "@/components/certificates/issue-certificates"
import {
  batchById,
  batches,
  courseById,
  programmeOf,
} from "@/lib/mock/academics"
import {
  candidatesFor,
  certificateTemplates,
  certificates,
  eligibility,
  nextCertificateNumber,
} from "@/lib/mock/exams"

export const metadata: Metadata = { title: "Issue certificates" }

export default function IssuePage() {
  const live = batches.filter((b) => b.status !== "Upcoming")
  const awardTemplate = certificateTemplates[0]!
  const candidates = live.flatMap((b) =>
    candidatesFor(b.id).map((s) => {
      const e = eligibility(s, awardTemplate)
      const batch = batchById(s.batchId)
      return {
        studentId: s.id,
        name: s.name,
        fatherName: s.fatherName,
        batchId: b.id,
        batch: b.code,
        course: courseById(batch.courseId).name,
        programme: programmeOf(batch.courseId).name,
        award: e.award.award,
        credits: e.award.totalCredits,
        results: e.results,
        attendance: e.attendance,
        fees: e.fees,
        issued: Object.fromEntries(
          certificates
            .filter((c) => c.studentId === s.id && c.status === "Valid")
            .map((c) => [c.templateId, c.number]),
        ),
      }
    }),
  )
  return (
    <>
      <PageHeader
        title="Issue certificates"
        description="Pick a template and batch. Only students who meet the template's rules (results, attendance, fees) can be selected."
      />
      <IssueCertificates
        templates={certificateTemplates.filter((t) => t.active)}
        batches={live.map((b) => ({ id: b.id, code: b.code }))}
        candidates={candidates}
        firstNumber={Number(nextCertificateNumber().slice(10))}
      />
    </>
  )
}
