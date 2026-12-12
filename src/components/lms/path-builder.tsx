"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { ArrowDown, ArrowUp, Award, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { EmptyState } from "@/components/shared/empty-state"
import { savePaths } from "@/server/modules/engagement/actions"

export type PathDraft = {
  id: string
  title: string
  description: string
  courses: { courseId: string; required: boolean }[]
  certificate: string
}

/** Learning paths: an ordered chain of courses that ends in a path certificate. */
export function PathBuilder({
  initial,
  courses,
}: {
  initial: PathDraft[]
  courses: { id: string; name: string }[]
}) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [paths, setPaths] = useState(initial)
  const nameOf = (id: string) => courses.find((c) => c.id === id)?.name ?? id
  const update = (i: number, p: PathDraft) =>
    setPaths((all) => all.map((x, k) => (k === i ? p : x)))

  return (
    <div className="grid gap-4">
      {!paths.length && (
        <EmptyState
          icon={Award}
          title="No learning paths yet"
          description="Chain two or more courses into a path that ends in a certificate."
        />
      )}
      {paths.map((p, i) => {
        const free = courses.filter(
          (c) => !p.courses.some((x) => x.courseId === c.id),
        )
        const move = (k: number, by: -1 | 1) => {
          const next = [...p.courses]
          ;[next[k], next[k + by]] = [next[k + by]!, next[k]!]
          update(i, { ...p, courses: next })
        }
        return (
          <Card key={p.id}>
            <CardContent className="grid gap-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor={`lp-${p.id}-title`}>
                    Path name
                  </FieldLabel>
                  <Input
                    id={`lp-${p.id}-title`}
                    value={p.title}
                    onChange={(e) => update(i, { ...p, title: e.target.value })}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor={`lp-${p.id}-cert`}>
                    Path certificate
                  </FieldLabel>
                  <Input
                    id={`lp-${p.id}-cert`}
                    value={p.certificate}
                    onChange={(e) =>
                      update(i, { ...p, certificate: e.target.value })
                    }
                  />
                </Field>
                <Field className="sm:col-span-2">
                  <FieldLabel htmlFor={`lp-${p.id}-desc`}>
                    Description
                  </FieldLabel>
                  <Textarea
                    id={`lp-${p.id}-desc`}
                    rows={2}
                    value={p.description}
                    onChange={(e) =>
                      update(i, { ...p, description: e.target.value })
                    }
                  />
                </Field>
              </div>
              <ol className="grid gap-2">
                {p.courses.map((c, k) => (
                  <li
                    key={c.courseId}
                    className="flex flex-wrap items-center gap-3 rounded-lg border p-2.5 text-sm"
                  >
                    <span className="grid size-7 place-items-center rounded-full bg-muted text-xs font-semibold">
                      {k + 1}
                    </span>
                    <span className="min-w-0 flex-1 font-medium">
                      {nameOf(c.courseId)}
                    </span>
                    <label className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Switch
                        size="sm"
                        checked={c.required}
                        onCheckedChange={(v) =>
                          update(i, {
                            ...p,
                            courses: p.courses.map((x, j) =>
                              j === k ? { ...x, required: v } : x,
                            ),
                          })
                        }
                      />
                      {c.required ? "Required" : "Optional"}
                    </label>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Move up"
                      disabled={k === 0}
                      onClick={() => move(k, -1)}
                    >
                      <ArrowUp />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Move down"
                      disabled={k === p.courses.length - 1}
                      onClick={() => move(k, 1)}
                    >
                      <ArrowDown />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Remove ${nameOf(c.courseId)}`}
                      disabled={p.courses.length <= 2}
                      onClick={() =>
                        update(i, {
                          ...p,
                          courses: p.courses.filter((_, j) => j !== k),
                        })
                      }
                    >
                      <Trash2 />
                    </Button>
                  </li>
                ))}
                <li className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Award className="size-4" /> Ends with the “{p.certificate}”
                  certificate
                </li>
              </ol>
              {free.length > 0 && (
                <Select
                  value={null}
                  items={free.map((c) => ({ value: c.id, label: c.name }))}
                  onValueChange={(v) =>
                    v &&
                    update(i, {
                      ...p,
                      courses: [...p.courses, { courseId: v, required: true }],
                    })
                  }
                >
                  <SelectTrigger aria-label="Add a course" className="w-72">
                    <SelectValue placeholder="Add a course…" />
                  </SelectTrigger>
                  <SelectContent>
                    {free.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </CardContent>
          </Card>
        )
      })}
      <div className="flex flex-wrap justify-between gap-2">
        <Button
          variant="outline"
          onClick={() =>
            setPaths((all) => [
              ...all,
              {
                id: `new-${all.length + 1}`,
                title: "New path",
                description: "",
                courses: courses
                  .slice(0, 2)
                  .map((c) => ({ courseId: c.id, required: true })),
                certificate: "Pathway certificate",
              },
            ])
          }
        >
          <Plus /> New path
        </Button>
        <Button
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await savePaths({
                paths: paths.map((p) => ({
                  ...p,
                  id: p.id.startsWith("new-") ? undefined : p.id,
                })),
              })
              if (!r.ok) return void toast.error(r.error)
              toast.success("Learning paths saved", {
                description: "Students see them under Learning paths.",
              })
              router.refresh()
            })
          }
        >
          Save paths
        </Button>
      </div>
    </div>
  )
}
