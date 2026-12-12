"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { SectionTitle } from "@/components/shared/info-list"
import { rubricScore, type Rubric } from "@/lib/lms-rules"
import { saveRubrics } from "@/server/modules/lms/actions"

/** Rubrics added on screen carry this id prefix until saved. */
const NEW = "new-"

const newCriterion = (n: number): Rubric["criteria"][number] => ({
  id: `c-${n}-${Math.random().toString(36).slice(2, 7)}`,
  name: "",
  levels: [
    { label: "Weak", points: 0 },
    { label: "Good", points: 5 },
  ],
})

function RubricEditor({
  rubric,
  onChange,
}: {
  rubric: Rubric
  onChange: (r: Rubric) => void
}) {
  const setCriterion = (i: number, c: Rubric["criteria"][number]) =>
    onChange({
      ...rubric,
      criteria: rubric.criteria.map((x, k) => (k === i ? c : x)),
    })
  const top = Object.fromEntries(
    rubric.criteria.map((c) => [c.id, c.levels.length - 1]),
  )
  return (
    <div className="grid gap-3">
      <Input
        aria-label="Rubric title"
        className="max-w-sm font-medium"
        value={rubric.title}
        onChange={(e) => onChange({ ...rubric, title: e.target.value })}
      />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <tbody className="divide-y">
            {rubric.criteria.map((c, i) => (
              <tr key={c.id}>
                <td className="w-48 py-2 pe-2 align-top">
                  <Input
                    aria-label={`Criterion ${i + 1}`}
                    placeholder="Criterion"
                    className="h-8"
                    value={c.name}
                    onChange={(e) =>
                      setCriterion(i, { ...c, name: e.target.value })
                    }
                  />
                </td>
                {c.levels.map((l, k) => (
                  <td key={k} className="py-2 pe-2 align-top">
                    <div className="grid gap-1 rounded-lg border p-2">
                      <Input
                        aria-label={`${c.name || "Criterion"} level ${k + 1}`}
                        className="h-7 text-xs"
                        value={l.label}
                        onChange={(e) =>
                          setCriterion(i, {
                            ...c,
                            levels: c.levels.map((x, j) =>
                              j === k ? { ...x, label: e.target.value } : x,
                            ),
                          })
                        }
                      />
                      <Input
                        aria-label={`${c.name || "Criterion"} level ${k + 1} points`}
                        inputMode="numeric"
                        className="h-7 w-16 text-xs"
                        value={String(l.points)}
                        onChange={(e) =>
                          setCriterion(i, {
                            ...c,
                            levels: c.levels.map((x, j) =>
                              j === k
                                ? {
                                    ...x,
                                    points: Number(
                                      e.target.value.replace(/\D/g, ""),
                                    ),
                                  }
                                : x,
                            ),
                          })
                        }
                      />
                    </div>
                  </td>
                ))}
                <td className="py-2 align-top">
                  <div className="flex gap-0.5">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Add level"
                      disabled={c.levels.length >= 5}
                      onClick={() =>
                        setCriterion(i, {
                          ...c,
                          levels: [
                            ...c.levels,
                            { label: "New level", points: 0 },
                          ],
                        })
                      }
                    >
                      <Plus />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Remove criterion"
                      disabled={rubric.criteria.length <= 1}
                      onClick={() =>
                        onChange({
                          ...rubric,
                          criteria: rubric.criteria.filter((_, k) => k !== i),
                        })
                      }
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            onChange({
              ...rubric,
              criteria: [
                ...rubric.criteria,
                newCriterion(rubric.criteria.length),
              ],
            })
          }
        >
          <Plus /> Criterion
        </Button>
        <span className="text-sm text-muted-foreground">
          Top score {rubricScore(rubric, top).max} points
        </span>
      </div>
    </div>
  )
}

/** Shared marking rubrics: criteria in rows, levels with points in columns. */
export function RubricLibrary({ initial }: { initial: Rubric[] }) {
  const router = useRouter()
  const [rubrics, setRubrics] = useState(initial)
  const [pending, startTransition] = useTransition()

  function save() {
    startTransition(async () => {
      const result = await saveRubrics({
        rubrics: rubrics.map((r) => ({
          id: r.id.startsWith(NEW) ? undefined : r.id,
          title: r.title,
          criteria: r.criteria,
        })),
      })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      toast.success("Rubrics saved", {
        description: "Use them on any assignment.",
      })
      router.refresh()
    })
  }

  return (
    <div className="grid gap-4">
      {!rubrics.length && (
        <p className="text-sm text-muted-foreground">
          No rubrics yet. Add one to mark assignments criterion by criterion.
        </p>
      )}
      {rubrics.map((r, i) => (
        <Card key={r.id}>
          <CardContent className="grid gap-3">
            <RubricEditor
              rubric={r}
              onChange={(next) =>
                setRubrics((all) => all.map((x, k) => (k === i ? next : x)))
              }
            />
          </CardContent>
        </Card>
      ))}
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3">
          <SectionTitle
            title="New rubric"
            description="Start with two criteria and adjust the levels."
          />
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() =>
                setRubrics((all) => [
                  ...all,
                  {
                    id: `${NEW}${crypto.randomUUID()}`,
                    title: "New rubric",
                    criteria: [newCriterion(0), newCriterion(1)],
                  },
                ])
              }
            >
              <Plus /> Add rubric
            </Button>
            <Button disabled={!rubrics.length || pending} onClick={save}>
              {pending ? "Saving…" : "Save rubrics"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
