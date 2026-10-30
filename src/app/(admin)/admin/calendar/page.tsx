import type { Metadata } from "next"
import Link from "next/link"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/shared/page-header"
import { CampusCalendar } from "@/components/schedule/campus-calendar"
import { calendarItems } from "@/lib/mock/calendar"

export const metadata: Metadata = { title: "Calendar" }

export default function CalendarPage() {
  return (
    <>
      <PageHeader
        title="Calendar"
        description="Classes, exams, events, holidays and deadlines in one shared calendar."
        actions={
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href="/admin/timetable" />}
          >
            <Plus /> Add class slot
          </Button>
        }
      />
      <CampusCalendar items={calendarItems} />
    </>
  )
}
