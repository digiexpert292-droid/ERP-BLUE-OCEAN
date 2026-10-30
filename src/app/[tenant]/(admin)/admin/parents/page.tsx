import type { Metadata } from "next"
import { ParentsManager } from "@/components/people/parents-manager"
import { guardians, students } from "@/lib/mock/people"

export const metadata: Metadata = { title: "Parents" }

export default function ParentsPage() {
  return (
    <ParentsManager
      guardians={guardians}
      students={students.map((s) => ({ id: s.id, name: s.name }))}
    />
  )
}
