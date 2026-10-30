import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { BackupsPanel, type Backup } from "@/components/settings/settings-forms"
import { TODAY, addDays } from "@/lib/time"

export const metadata: Metadata = { title: "Backups" }

const backups: Backup[] = Array.from({ length: 8 }, (_, i) => ({
  id: `BK-${8 - i}`,
  at: `${addDays(TODAY, -i)}T21:00:00Z`,
  size: `${405 - i * 3} MB`,
  kind: i === 3 ? "Manual" : "Automatic",
  status: i === 5 ? "Failed" : "Complete",
}))

export default function BackupsPage() {
  return (
    <>
      <PageHeader
        title="Backups"
        description="Daily automatic backups, manual backups and restore."
      />
      <BackupsPanel initial={backups} />
    </>
  )
}
