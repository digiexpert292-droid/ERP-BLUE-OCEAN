"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { CalendarOff, Pencil, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { EmptyState } from "@/components/shared/empty-state"
import { RecordsView } from "@/components/shared/records-view"
import { ViewToggle, type RecordView } from "@/components/shared/view-toggle"
import { StatusBadge } from "@/components/shared/status-badge"
import { TextField } from "@/components/settings/settings-forms"
import {
  addHoliday,
  deleteHoliday,
  updateHoliday,
} from "@/server/modules/schedule/actions"
import type { HolidayRow } from "@/server/modules/schedule/holidays"

/** Public and institute holidays; classes are not scheduled on them. */
export function HolidaysManager({
  holidays,
  canEdit,
}: {
  holidays: HolidayRow[]
  /** Add, edit and remove; off for view-only roles. */
  canEdit: boolean
}) {
  const router = useRouter()
  const [view, setView] = useState<RecordView>("list")
  const [open, setOpen] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [date, setDate] = useState("")
  const [name, setName] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [saving, startSaving] = useTransition()
  const [removing, startRemoving] = useTransition()
  const valid = !!date && name.trim().length >= 3

  const startAdd = () => {
    setEditId(null)
    setDate("")
    setName("")
    setError(null)
    setOpen(true)
  }
  const startEdit = (h: HolidayRow) => {
    setEditId(h.id)
    setDate(h.date)
    setName(h.name)
    setError(null)
    setOpen(true)
  }

  const add = () =>
    startSaving(async () => {
      setError(null)
      const result = editId
        ? await updateHoliday({ id: editId, date, name })
        : await addHoliday({ date, name })
      if (!result.ok) {
        setError(
          Object.values(result.fieldErrors ?? {})[0]?.[0] ?? result.error,
        )
        return
      }
      const n = result.data.cancelled
      toast.success(`${name.trim()} ${editId ? "updated" : "added"}`, {
        description: n
          ? `${n} class${n === 1 ? "" : "es"} on that day cancelled.`
          : editId
            ? undefined
            : "No classes were scheduled that day.",
      })
      setOpen(false)
      setDate("")
      setName("")
      router.refresh()
    })

  const remove = (h: HolidayRow) =>
    startRemoving(async () => {
      const result = await deleteHoliday({ id: h.id })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      toast.success(`${h.name} removed`, {
        description: "Classes cancelled for it stay cancelled.",
      })
      router.refresh()
    })

  return (
    <div className="grid gap-4">
      <div className="flex justify-end gap-2">
        {holidays.length > 0 && <ViewToggle view={view} onChange={setView} />}
        <Dialog open={open} onOpenChange={setOpen}>
          {canEdit && (
            <Button onClick={startAdd}>
              <Plus /> Add holiday
            </Button>
          )}
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>
                {editId ? "Edit holiday" : "Add holiday"}
              </DialogTitle>
              <DialogDescription>
                Classes scheduled on this day are cancelled.
                {editId &&
                  " Moving it does not bring back classes already cancelled."}
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4">
              <TextField
                id="hd-date"
                label="Date"
                type="date"
                value={date}
                onChange={setDate}
              />
              <TextField
                id="hd-name"
                label="Name"
                value={name}
                onChange={setName}
              />
              {error && (
                <p className="text-sm text-destructive" role="alert">
                  {error}
                </p>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button disabled={!valid || saving} onClick={add}>
                {saving ? "Saving…" : editId ? "Save changes" : "Add holiday"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
      {holidays.length ? (
        <RecordsView
          view={view}
          items={holidays}
          rowKey={(h) => h.id}
          titleLabel="Holiday"
          title={(h) => h.name}
          fields={[
            { label: "Date", cell: (h) => h.label },
            {
              label: "Status",
              cell: (h) => (
                <StatusBadge
                  status={h.past ? "Past" : "Upcoming"}
                  tone={h.past ? "neutral" : "info"}
                />
              ),
            },
          ]}
          actions={(h) =>
            h.past || !canEdit ? null : (
              <>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Edit ${h.name}`}
                  onClick={() => startEdit(h)}
                >
                  <Pencil />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Remove ${h.name}`}
                  disabled={removing}
                  onClick={() => remove(h)}
                >
                  <Trash2 />
                </Button>
              </>
            )
          }
        />
      ) : (
        <EmptyState
          icon={CalendarOff}
          title="No holidays yet"
          description="Add public and institute holidays; the timetable skips them."
        />
      )}
    </div>
  )
}
