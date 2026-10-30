import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { TemplateDesigner } from "@/components/certificates/template-designer"
import { certificateTemplates, nextCertificateNumber } from "@/lib/mock/exams"
import { TODAY } from "@/lib/time"

export const metadata: Metadata = { title: "Certificate templates" }

export default function TemplatesPage() {
  return (
    <>
      <PageHeader
        title="Certificate templates"
        description="Design the wording, colours and signatures, and set what a student must meet before a certificate can be issued."
      />
      <TemplateDesigner
        initial={certificateTemplates}
        sample={{
          number: nextCertificateNumber(),
          studentName: "Ayesha Siddiqui",
          studentId: "BO-2400",
          fatherName: "Imran Siddiqui",
          course: "HNC in Business Management",
          programme: "BTEC Level 4 Higher National Certificate",
          award: "Merit",
          credits: 120,
          batch: "HNC Business B1",
          issued: TODAY,
        }}
      />
    </>
  )
}
