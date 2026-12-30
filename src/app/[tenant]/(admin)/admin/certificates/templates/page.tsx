import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { TemplateDesigner } from "@/components/certificates/template-designer"
import { campusToday } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { templatesView } from "@/server/modules/certificates/templates"

export const metadata: Metadata = { title: "Certificate templates" }

async function Designer() {
  const ctx = await getContext()
  const { templates, canEdit, canDelete, nextNumber } = await templatesView(ctx)
  return (
    <TemplateDesigner
      initial={templates}
      canEdit={canEdit}
      canDelete={canDelete}
      sample={{
        number: nextNumber,
        studentName: "Ayesha Siddiqui",
        studentId: "BO-2400",
        fatherName: "Imran Siddiqui",
        course: "HNC in Business Management",
        programme: "BTEC Level 4 Higher National Certificate",
        award: "Merit",
        credits: 120,
        batch: "HNC Business B1",
        issued: campusToday(),
      }}
    />
  )
}

export default function TemplatesPage() {
  return (
    <>
      <PageHeader
        title="Certificate templates"
        description="Design the wording, colours and signatures, and set what a student must meet before a certificate can be issued."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Designer />
      </Suspense>
    </>
  )
}
