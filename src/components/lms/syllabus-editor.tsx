"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { SectionTitle } from "@/components/shared/info-list"
import { saveSyllabus } from "@/server/modules/engagement/actions"

type Course = {
  id: string
  name: string
  units: { unit: string; topics: string[] }[]
}

/** The desk types each unit's topics, one per line. */
export function SyllabusEditor({ courses }: { courses: Course[] }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [courseId, setCourseId] = useState(courses[0]?.id ?? "")
  const course = courses.find((c) => c.id === courseId)
  const [text, setText] = useState<Record<string, string>>({})
  if (!course) return null
  const key = (unit: string) => `${course.id}:${unit}`
  const valueOf = (u: Course["units"][number]) =>
    text[key(u.unit)] ?? u.topics.join("\n")

  return (
    <Card>
      <CardContent className="grid gap-4">
        <SectionTitle
          title="Syllabus topics"
          description="One topic per line. Trainers plan their weeks from these."
          action={
            <Select
              value={courseId}
              items={courses.map((c) => ({ value: c.id, label: c.name }))}
              onValueChange={(v) => v && setCourseId(v)}
            >
              <SelectTrigger aria-label="Course" className="w-64">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {courses.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          }
        />
        <div className="grid gap-4 md:grid-cols-2">
          {course.units.map((u) => (
            <Field key={u.unit}>
              <FieldLabel htmlFor={key(u.unit)}>{u.unit}</FieldLabel>
              <Textarea
                id={key(u.unit)}
                rows={5}
                value={valueOf(u)}
                onChange={(e) =>
                  setText((t) => ({ ...t, [key(u.unit)]: e.target.value }))
                }
              />
              <div className="flex items-center justify-between gap-2">
                <FieldDescription>
                  {
                    valueOf(u)
                      .split("\n")
                      .filter((x) => x.trim()).length
                  }{" "}
                  topics
                </FieldDescription>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={pending}
                  onClick={() =>
                    start(async () => {
                      const r = await saveSyllabus({
                        courseId: course.id,
                        unit: u.unit,
                        topics: valueOf(u)
                          .split("\n")
                          .map((x) => x.trim())
                          .filter(Boolean),
                      })
                      if (!r.ok) return void toast.error(r.error)
                      toast.success(`${u.unit} saved`)
                      router.refresh()
                    })
                  }
                >
                  Save unit
                </Button>
              </div>
            </Field>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
