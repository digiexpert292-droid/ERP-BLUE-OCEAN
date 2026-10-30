import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { BackButton } from "@/components/shared/profile-header"
import { TrainerWizard } from "@/components/people/trainer-wizard"

export const metadata: Metadata = { title: "Add trainer" }

export default function NewTrainerPage() {
  return (
    <>
      <BackButton href="/admin/trainers" label="Trainers" />
      <PageHeader
        className="mt-2"
        title="Add trainer"
        description="Enter details, choose permissions, assign batches, then send the login invite."
      />
      <TrainerWizard />
    </>
  )
}
