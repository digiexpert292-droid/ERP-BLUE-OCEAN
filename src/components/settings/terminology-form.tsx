"use client"

import { useState } from "react"
import { RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { SectionTitle } from "@/components/shared/info-list"
import { SaveBar } from "@/components/settings/settings-forms"
import { instituteTypeLabel } from "@/lib/platform-rules"
import { withTermOverrides } from "@/lib/settings-rules"
import type { InstituteType } from "@/lib/tenancy"
import { termKeys, termsFor, type TermKey } from "@/lib/terms"

const termLabel: Record<TermKey, string> = {
  trainer: "Person who teaches",
  trainers: "… plural",
  batch: "Teaching group",
  batches: "… plural",
  course: "What is taught",
  courses: "… plural",
  programme: "Level or programme",
  intake: "Start period",
  unit: "Part of a course",
  enrolment: "Joining a course",
  student: "Learner",
  students: "… plural",
}

/** The institute's own words for the product's terms; blank keeps the default. */
export function TerminologyForm({
  type,
  initial,
}: {
  type: InstituteType
  initial: Partial<Record<TermKey, string>>
}) {
  const [overrides, setOverrides] = useState(initial)
  const base = termsFor(type)
  const terms = withTermOverrides(base, overrides)
  const lower = (s: string) => s.toLowerCase()

  return (
    <div className="grid gap-6">
      <Card>
        <CardContent className="grid gap-4">
          <SectionTitle
            title={`${instituteTypeLabel[type]} words`}
            description="Institute type is set by the product team. Rename any word below; leave it blank to keep the default."
          />
          <p className="rounded-lg bg-muted/60 p-3 text-sm">
            Add a {lower(terms.student)} to a {lower(terms.batch)} of{" "}
            {lower(terms.course)}, taught by a {lower(terms.trainer)}.
          </p>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Term</TableHead>
                  <TableHead>Default</TableHead>
                  <TableHead>Your word</TableHead>
                  <TableHead>Shown as</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {termKeys.map((key) => (
                  <TableRow key={key}>
                    <TableCell className="text-muted-foreground">
                      {termLabel[key]}
                    </TableCell>
                    <TableCell>{base[key]}</TableCell>
                    <TableCell>
                      <Input
                        aria-label={`Your word for ${base[key]}`}
                        className="h-8 max-w-48"
                        placeholder={base[key]}
                        value={overrides[key] ?? ""}
                        onChange={(e) =>
                          setOverrides({ ...overrides, [key]: e.target.value })
                        }
                      />
                    </TableCell>
                    <TableCell className="font-medium">{terms[key]}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
      <div className="flex justify-between gap-2">
        <Button variant="outline" onClick={() => setOverrides({})}>
          <RotateCcw /> Reset all
        </Button>
        <SaveBar />
      </div>
    </div>
  )
}
