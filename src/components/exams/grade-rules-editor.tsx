"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Plus, RotateCcw, Save, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { SectionTitle } from "@/components/shared/info-list"
import { StatusBadge } from "@/components/shared/status-badge"
import type { GradeRule } from "@/lib/exam-rules"
import { gradeFor } from "@/lib/exam-rules"
import { saveGradeRules } from "@/server/modules/exams/actions"

const samples = [92, 78, 66, 55, 49, 31]

export function GradeRulesEditor({
  rules: initial,
  canEdit,
}: {
  rules: GradeRule[]
  canEdit: boolean
}) {
  const router = useRouter()
  const [saving, startSaving] = useTransition()
  const [rules, setRules] = useState(initial)
  const sorted = [...rules].sort((a, b) => b.min - a.min)
  const names = rules.map((r) => r.grade.trim().toLowerCase())
  const problems = [
    !rules.some((r) => r.min === 0) && "One band must start at 0.",
    new Set(rules.map((r) => r.min)).size !== rules.length &&
      "Two bands have the same minimum.",
    new Set(names).size !== names.length && "Grade names must be different.",
    names.some((n) => !n) && "Every band needs a name.",
    !rules.some((r) => r.passing) && "At least one band must be a pass.",
    rules.some((r) => r.min < 0 || r.min > 100) && "Minimums go from 0 to 100.",
  ].filter(Boolean) as string[]

  function patch(i: number, p: Partial<GradeRule>) {
    setRules((list) => list.map((r, k) => (k === i ? { ...r, ...p } : r)))
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <Card className="gap-0 py-0">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b p-4">
          <div>
            <h2 className="font-semibold">Bands (all programmes)</h2>
            <p className="text-sm text-muted-foreground">
              A score gets the highest band whose minimum it reaches.
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setRules(initial)}
            >
              <RotateCcw /> Reset
            </Button>
            <Button
              size="sm"
              disabled={!canEdit || saving || problems.length > 0}
              onClick={() =>
                startSaving(async () => {
                  const r = await saveGradeRules({ rules })
                  if (!r.ok) {
                    toast.error(r.error)
                    return
                  }
                  toast.success("Grade rules saved", {
                    description:
                      "Used for new results; published results keep their grade.",
                  })
                  router.refresh()
                })
              }
            >
              <Save /> Save
            </Button>
          </div>
        </div>
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead>Grade</TableHead>
              <TableHead className="w-32">Minimum %</TableHead>
              <TableHead>Range</TableHead>
              <TableHead>Counts as pass</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rules.map((r, i) => {
              const rank = sorted.indexOf(r)
              const upper = rank > 0 ? sorted[rank - 1]!.min - 1 : 100
              return (
                <TableRow key={i}>
                  <TableCell>
                    <Input
                      aria-label="Grade name"
                      className="h-8 max-w-44"
                      value={r.grade}
                      onChange={(e) => patch(i, { grade: e.target.value })}
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      aria-label={`Minimum for ${r.grade}`}
                      inputMode="numeric"
                      className="h-8 w-20"
                      value={r.min}
                      onChange={(e) =>
                        patch(i, {
                          min: Number(e.target.value.replace(/\D/g, "")) || 0,
                        })
                      }
                    />
                  </TableCell>
                  <TableCell className="text-muted-foreground tabular-nums">
                    {r.min}–{upper}
                  </TableCell>
                  <TableCell>
                    <Switch
                      checked={r.passing}
                      onCheckedChange={(c) => patch(i, { passing: c })}
                      aria-label={`${r.grade} counts as pass`}
                    />
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Remove ${r.grade}`}
                      disabled={rules.length <= 2}
                      onClick={() =>
                        setRules((list) => list.filter((_, k) => k !== i))
                      }
                    >
                      <Trash2 />
                    </Button>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t p-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              setRules((list) => [
                ...list,
                { grade: "", min: 90, passing: true },
              ])
            }
          >
            <Plus /> Add band
          </Button>
          {problems.length > 0 && (
            <p className="text-xs text-destructive">{problems[0]}</p>
          )}
        </div>
      </Card>
      <Card className="h-fit">
        <CardContent>
          <SectionTitle title="Try it" description="How sample scores grade." />
          <ul className="grid gap-2 text-sm">
            {samples.map((n) => {
              const g = problems.length ? null : gradeFor(n, rules)
              return (
                <li key={n} className="flex items-center justify-between gap-2">
                  <span className="tabular-nums">{n}%</span>
                  {g ? (
                    <StatusBadge
                      status={g.grade}
                      tone={g.passing ? "success" : "danger"}
                    />
                  ) : (
                    "—"
                  )}
                </li>
              )
            })}
          </ul>
        </CardContent>
      </Card>
    </div>
  )
}
