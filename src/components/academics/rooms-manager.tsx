"use client"

import { useState, useTransition } from "react"
import { DoorOpen, Monitor, Plus, Users } from "lucide-react"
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { createRoom } from "@/server/modules/academics/actions"
import type { RoomType, RoomView } from "@/server/modules/academics/rooms"

const typeItems = [
  { value: "Physical", label: "Physical room" },
  { value: "Online", label: "Online room (Zoom / Meet)" },
]

export function RoomsManager({ initial }: { initial: RoomView[] }) {
  const [rooms, setRooms] = useState(initial)
  const [open, setOpen] = useState(false)
  const [saving, startSaving] = useTransition()
  const [draft, setDraft] = useState({
    name: "",
    type: "Physical",
    capacity: "",
    location: "",
  })
  const valid =
    draft.name.trim().length > 1 &&
    Number(draft.capacity) > 0 &&
    draft.location.trim()

  const add = () =>
    startSaving(async () => {
      const result = await createRoom(draft)
      if (!result.ok) {
        const fieldError = Object.values(result.fieldErrors ?? {})[0]?.[0]
        toast.error(fieldError ?? result.error)
        return
      }
      setRooms((r) => [...r, result.data])
      toast.success(`${result.data.name} added`)
      setDraft({ name: "", type: "Physical", capacity: "", location: "" })
      setOpen(false)
    })

  const groups: RoomType[] = ["Physical", "Online"]

  return (
    <>
      <PageHeader
        title="Rooms"
        description="Classrooms on campus and online rooms with Zoom or Google Meet links."
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus /> Add room
          </Button>
        }
      />
      {rooms.length === 0 && (
        <EmptyState
          icon={DoorOpen}
          title="No rooms yet"
          description="Add your classrooms and online rooms; batches and the timetable use them."
        />
      )}
      {groups.map((type) => (
        <section key={type} className="mb-6">
          <h2 className="mb-3 text-sm font-semibold tracking-wide text-muted-foreground uppercase">
            {type === "Physical" ? "On campus" : "Online"}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {rooms
              .filter((r) => r.type === type)
              .map((r) => {
                const Icon = r.type === "Online" ? Monitor : DoorOpen
                return (
                  <Card key={r.id} className="gap-3 p-5">
                    <div className="flex items-start gap-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-wave-100 text-navy-700 dark:bg-wave-400/15 dark:text-wave-400">
                        <Icon className="size-5" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold">{r.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {r.location}
                        </p>
                      </div>
                      <span className="ml-auto inline-flex items-center gap-1 text-xs text-muted-foreground">
                        <Users className="size-3.5" /> {r.capacity}
                      </span>
                    </div>
                    {r.features.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {r.features.map((f) => (
                          <span
                            key={f}
                            className="rounded-full bg-muted px-2 py-0.5 text-xs"
                          >
                            {f}
                          </span>
                        ))}
                      </div>
                    )}
                    <p className="border-t pt-3 text-xs text-muted-foreground">
                      {r.batches.length
                        ? `Used by ${r.batches.join(", ")}`
                        : "Not used by any batch"}
                    </p>
                  </Card>
                )
              })}
          </div>
        </section>
      ))}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add room</DialogTitle>
            <DialogDescription>
              Rooms are used for the timetable clash check.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <Field>
              <FieldLabel htmlFor="room-name">
                Name<span className="text-destructive">*</span>
              </FieldLabel>
              <Input
                id="room-name"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                placeholder="Room 5"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="room-type">Type</FieldLabel>
              <Select
                value={draft.type}
                items={typeItems}
                onValueChange={(v) => v && setDraft({ ...draft, type: v })}
              >
                <SelectTrigger id="room-type" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {typeItems.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field>
                <FieldLabel htmlFor="room-cap">
                  Capacity<span className="text-destructive">*</span>
                </FieldLabel>
                <Input
                  id="room-cap"
                  inputMode="numeric"
                  value={draft.capacity}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      capacity: e.target.value.replace(/\D/g, ""),
                    })
                  }
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="room-loc">
                  {draft.type === "Online" ? "Platform" : "Location"}
                  <span className="text-destructive">*</span>
                </FieldLabel>
                <Input
                  id="room-loc"
                  value={draft.location}
                  onChange={(e) =>
                    setDraft({ ...draft, location: e.target.value })
                  }
                  placeholder={draft.type === "Online" ? "Zoom" : "First floor"}
                />
              </Field>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button disabled={!valid || saving} onClick={add}>
              {saving ? "Saving…" : "Add room"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
