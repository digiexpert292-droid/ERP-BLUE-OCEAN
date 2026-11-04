"use client"

import { useState } from "react"
import { ArrowDown, ArrowUp, ChevronDown, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { SaveBar } from "@/components/settings/settings-forms"
import { instituteTypeLabel } from "@/lib/platform-rules"
import {
  fieldKey,
  structureTemplate,
  type StructureLevel,
} from "@/lib/settings-rules"
import type { InstituteType } from "@/lib/tenancy"

const MIN_LEVELS = 3
const MAX_LEVELS = 7

const templates = Object.entries(instituteTypeLabel).map(([value, label]) => ({
  value,
  label: `${label} template`,
}))

/**
 * The chain of academic levels (Session → Class → Section …). `compact` is the
 * setup wizard's version: labels only, no template switch or save bar.
 */
export function StructureEditor({
  type,
  compact,
}: {
  type: InstituteType
  compact?: boolean
}) {
  const [levels, setLevels] = useState<StructureLevel[]>(() =>
    structureTemplate(type),
  )
  const [pending, setPending] = useState<InstituteType | null>(null)

  const rename = (i: number, label: string) =>
    setLevels((l) => l.map((x, n) => (n === i ? { ...x, label } : x)))
  const move = (i: number, by: -1 | 1) =>
    setLevels((l) => {
      const next = [...l]
      ;[next[i], next[i + by]] = [next[i + by], next[i]]
      return next
    })

  return (
    <div className="grid gap-4">
      {!compact && (
        <div className="flex flex-wrap items-end justify-between gap-3">
          <Field className="w-64">
            <FieldLabel htmlFor="st-template">Start from</FieldLabel>
            <Select
              value={null}
              items={templates}
              onValueChange={(v) => v && setPending(v as InstituteType)}
            >
              <SelectTrigger id="st-template" className="w-full">
                <SelectValue placeholder="Choose a template" />
              </SelectTrigger>
              <SelectContent>
                {templates.map((t) => (
                  <SelectItem key={t.value} value={t.value}>
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <p className="max-w-sm text-xs text-muted-foreground">
            Screens use these names from the School mode phase (P3).
          </p>
        </div>
      )}

      <ol className="grid gap-1">
        {levels.map((l, i) => (
          <li key={l.key + i} className="grid gap-1">
            <Card className="gap-0 py-0">
              <CardContent className="flex items-center gap-2 p-2.5">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold">
                  {i + 1}
                </span>
                <Input
                  aria-label={`Level ${i + 1} name`}
                  className="h-8 flex-1"
                  value={l.label}
                  onChange={(e) => rename(i, e.target.value)}
                />
                {!compact && (
                  <>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Move ${l.label} up`}
                      disabled={i === 0}
                      onClick={() => move(i, -1)}
                    >
                      <ArrowUp />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Move ${l.label} down`}
                      disabled={i === levels.length - 1}
                      onClick={() => move(i, 1)}
                    >
                      <ArrowDown />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Remove ${l.label}`}
                      disabled={levels.length <= MIN_LEVELS}
                      onClick={() =>
                        setLevels((x) => x.filter((_, n) => n !== i))
                      }
                    >
                      <Trash2 />
                    </Button>
                  </>
                )}
              </CardContent>
            </Card>
            {i < levels.length - 1 && (
              <ChevronDown className="mx-auto size-4 text-muted-foreground" />
            )}
          </li>
        ))}
      </ol>

      {!compact && (
        <div className="flex flex-wrap justify-between gap-2">
          <Button
            variant="outline"
            disabled={levels.length >= MAX_LEVELS}
            onClick={() =>
              setLevels((l) => [
                ...l,
                { key: fieldKey(`Level ${l.length + 1}`), label: "New level" },
              ])
            }
          >
            <Plus /> Add level
          </Button>
          <SaveBar />
        </div>
      )}

      <Dialog open={!!pending} onOpenChange={(o) => !o && setPending(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Start again from a template?</DialogTitle>
            <DialogDescription>
              Your level names are replaced with the{" "}
              {pending && instituteTypeLabel[pending].toLowerCase()} template.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPending(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (pending) {
                  setLevels(structureTemplate(pending))
                  toast.info(
                    `${instituteTypeLabel[pending]} template loaded — save to keep it.`,
                  )
                }
                setPending(null)
              }}
            >
              Use template
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
