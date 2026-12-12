"use client"

import { useState, useTransition } from "react"
import { Building2, Pencil, Plus } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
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
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import type { Campus } from "@/lib/tenancy"
import { createCampus, updateCampus } from "@/server/modules/settings/actions"

type Draft = { id?: string; name: string; code: string; city: string }
const blank: Draft = { name: "", code: "", city: "" }

/** The institute's campuses. Only the owner (Super Admin) can add or edit. */
export function CampusesManager({
  initial,
  canEdit,
}: {
  initial: Campus[]
  canEdit: boolean
}) {
  const [campuses, setCampuses] = useState(initial)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, startSaving] = useTransition()
  const editing = Boolean(draft?.id)
  const valid =
    draft !== null &&
    draft.name.trim().length > 1 &&
    /^[A-Za-z0-9]{2,10}$/.test(draft.code.trim()) &&
    draft.city.trim().length > 1

  const save = () =>
    startSaving(async () => {
      if (!draft) return
      const result = draft.id
        ? await updateCampus(draft)
        : await createCampus(draft)
      if (!result.ok) {
        const fieldError = Object.values(result.fieldErrors ?? {})[0]?.[0]
        toast.error(fieldError ?? result.error)
        return
      }
      const saved = result.data
      setCampuses((list) =>
        draft.id
          ? list.map((c) => (c.id === saved.id ? saved : c))
          : [...list, saved],
      )
      toast.success(`${saved.name} ${draft.id ? "saved" : "added"}`)
      setDraft(null)
    })

  return (
    <>
      <PageHeader
        title="Campuses"
        description={
          canEdit
            ? "Blue Ocean runs as one campus. Add another branch of the same institute here when you open one."
            : "The institute's campuses. Only the owner (Super Admin) can add or change them."
        }
        actions={
          canEdit && (
            <Button onClick={() => setDraft(blank)}>
              <Plus /> Add campus
            </Button>
          )
        }
      />
      {campuses.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No campus yet"
          description="Add the main campus to start."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {campuses.map((c) => (
            <Card key={c.id} className="flex-row items-center gap-3 p-5">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-wave-100 text-navy-700 dark:bg-wave-400/15 dark:text-wave-400">
                <Building2 className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{c.name}</p>
                <p className="text-xs text-muted-foreground">
                  {c.code} · {c.city}
                </p>
              </div>
              {canEdit && (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Edit ${c.name}`}
                  onClick={() =>
                    setDraft({
                      id: c.id,
                      name: c.name,
                      code: c.code,
                      city: c.city,
                    })
                  }
                >
                  <Pencil />
                </Button>
              )}
            </Card>
          ))}
        </div>
      )}
      {campuses.length > 1 && (
        <p className="mt-4 text-sm text-muted-foreground">
          With more than one campus, the owner, admins and accounts see a campus
          picker in the top bar.
        </p>
      )}

      <Dialog open={draft !== null} onOpenChange={(o) => !o && setDraft(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit campus" : "Add campus"}</DialogTitle>
            <DialogDescription>
              A campus is a branch of Blue Ocean, not a separate institute.
            </DialogDescription>
          </DialogHeader>
          {draft && (
            <div className="grid gap-4">
              <Field>
                <FieldLabel htmlFor="campus-name">Name</FieldLabel>
                <Input
                  id="campus-name"
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  placeholder="Lahore"
                />
              </Field>
              <div className="grid grid-cols-2 gap-4">
                <Field>
                  <FieldLabel htmlFor="campus-code">Code</FieldLabel>
                  <Input
                    id="campus-code"
                    value={draft.code}
                    maxLength={10}
                    onChange={(e) =>
                      setDraft({ ...draft, code: e.target.value.toUpperCase() })
                    }
                    placeholder="LHR"
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="campus-city">City</FieldLabel>
                  <Input
                    id="campus-city"
                    value={draft.city}
                    onChange={(e) =>
                      setDraft({ ...draft, city: e.target.value })
                    }
                    placeholder="Lahore"
                  />
                </Field>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDraft(null)}>
              Cancel
            </Button>
            <Button disabled={!valid || saving} onClick={save}>
              {saving ? "Saving…" : editing ? "Save" : "Add campus"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
