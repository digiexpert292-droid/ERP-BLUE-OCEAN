"use client"

import { ArrowDown, ArrowUp, Check } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import type { AttemptQuestion, Response } from "@/lib/lms-rules"
import { cn } from "@/lib/utils"

const optionClass = (on: boolean) =>
  cn(
    "flex items-center gap-3 rounded-xl border p-3 text-start text-sm transition-colors hover:bg-muted/50",
    on && "border-primary bg-wave-50 ring-1 ring-primary dark:bg-wave-400/10",
  )

/**
 * The answer control for one question, whatever its type. The question comes
 * without its answer key: matching choices and ordering items arrive sorted.
 */
export function AnswerInput({
  q,
  value,
  onChange,
}: {
  q: AttemptQuestion
  value: Response | undefined
  onChange: (value: Response) => void
}) {
  switch (q.type) {
    case "Multiple choice":
    case "True / false":
      return (
        <div
          className="grid gap-2"
          role="radiogroup"
          aria-label="Answer options"
        >
          {(q.options ?? []).map((o, k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={value === k}
              onClick={() => onChange(k)}
              className={optionClass(value === k)}
            >
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold">
                {String.fromCharCode(65 + k)}
              </span>
              {o}
            </button>
          ))}
        </div>
      )
    case "Multi-select": {
      const picked = (value as number[] | undefined) ?? []
      return (
        <div
          className="grid gap-2"
          role="group"
          aria-label="Choose all that apply"
        >
          {(q.options ?? []).map((o, k) => {
            const on = picked.includes(k)
            return (
              <button
                key={k}
                type="button"
                role="checkbox"
                aria-checked={on}
                onClick={() =>
                  onChange(on ? picked.filter((x) => x !== k) : [...picked, k])
                }
                className={optionClass(on)}
              >
                <span className="grid size-6 shrink-0 place-items-center rounded-md border bg-background">
                  {on && <Check className="size-4" />}
                </span>
                {o}
              </button>
            )
          })}
        </div>
      )
    }
    case "Fill in the blank":
    case "Numeric":
      return (
        <Input
          aria-label="Your answer"
          inputMode={q.type === "Numeric" ? "decimal" : undefined}
          className="max-w-xs"
          value={(value as string | undefined) ?? ""}
          onChange={(e) => onChange(e.target.value)}
        />
      )
    case "Matching": {
      const given = (value as Record<string, string> | undefined) ?? {}
      const rights = q.rights ?? []
      return (
        <div className="grid gap-2">
          {(q.lefts ?? []).map((left) => (
            <div key={left} className="flex items-center gap-3">
              <span className="w-32 shrink-0 text-sm font-medium">{left}</span>
              <Select
                value={given[left] ?? null}
                items={rights.map((r) => ({ value: r, label: r }))}
                onValueChange={(v) => v && onChange({ ...given, [left]: v })}
              >
                <SelectTrigger
                  aria-label={`Match for ${left}`}
                  className="w-48"
                >
                  <SelectValue placeholder="Choose" />
                </SelectTrigger>
                <SelectContent>
                  {rights.map((r) => (
                    <SelectItem key={r} value={r}>
                      {r}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ))}
        </div>
      )
    }
    case "Ordering": {
      const current = (value as string[] | undefined) ?? q.items ?? []
      const move = (i: number, by: -1 | 1) => {
        const next = [...current]
        ;[next[i], next[i + by]] = [next[i + by]!, next[i]!]
        onChange(next)
      }
      return (
        <ol className="grid gap-2">
          {current.map((item, i) => (
            <li
              key={item}
              className="flex items-center gap-2 rounded-xl border p-2 text-sm"
            >
              <span className="grid size-7 place-items-center rounded-full bg-muted text-xs font-semibold">
                {i + 1}
              </span>
              <span className="min-w-0 flex-1">{item}</span>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Move ${item} up`}
                disabled={i === 0}
                onClick={() => move(i, -1)}
              >
                <ArrowUp />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Move ${item} down`}
                disabled={i === current.length - 1}
                onClick={() => move(i, 1)}
              >
                <ArrowDown />
              </Button>
            </li>
          ))}
        </ol>
      )
    }
    // File responses are typed in a quiz; files go in through assignments.
    case "Short answer":
    case "Essay":
    case "File response":
      return (
        <Textarea
          rows={q.type === "Short answer" ? 6 : 10}
          aria-label="Your answer"
          placeholder="Type your answer"
          value={(value as string | undefined) ?? ""}
          onChange={(e) => onChange(e.target.value)}
        />
      )
  }
}
