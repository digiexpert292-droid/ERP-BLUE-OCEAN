"use client"

import { useState, useTransition } from "react"
import { DoorOpen, Monitor, Pencil, Plus, Users } from "lucide-react"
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
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { DeleteButton } from "@/components/shared/delete-button"
import { ViewToggle, type RecordView } from "@/components/shared/view-toggle"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import {
  createRoom,
  deleteRoom,
  updateRoom,
} from "@/server/modules/academics/actions"
import type { RoomType, RoomView } from "@/server/modules/academics/rooms"

const typeItems = [
  { value: "Physical", label: "Physical room" },
  { value: "Online", label: "Online room (Zoom / Meet)" },
]

type Draft = {
  id?: string
  name: string
  type: string
  capacity: string
  location: string
  joinUrl: string
}
const emptyDraft: Draft = {
  name: "",
  type: "Physical",
  capacity: "",
  location: "",
  joinUrl: "",
}

export function RoomsManager({
  initial,
  canEdit,
}: {
  initial: RoomView[]
  /** Add, edit and delete; off for view-only roles. */
  canEdit: boolean
}) {
  const [rooms, setRooms] = useState(initial)
  const [view, setView] = useState<RecordView>("grid")
  const [open, setOpen] = useState(false)
  const [saving, startSaving] = useTransition()
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const editing = !!draft.id
  const valid =
    draft.name.trim().length > 1 &&
    Number(draft.capacity) > 0 &&
    draft.location.trim()

  const startAdd = () => {
    setDraft(emptyDraft)
    setOpen(true)
  }
  const startEdit = (r: RoomView) => {
    setDraft({
      id: r.id,
      name: r.name,
      type: r.type,
      capacity: String(r.capacity),
      location: r.location,
      joinUrl: r.joinUrl,
    })
    setOpen(true)
  }

  const save = () =>
    startSaving(async () => {
      const payload = { ...draft, joinUrl: draft.joinUrl.trim() }
      const result = editing
        ? await updateRoom(payload)
        : await createRoom(payload)
      if (!result.ok) {
        const fieldError = Object.values(result.fieldErrors ?? {})[0]?.[0]
        toast.error(fieldError ?? result.error)
        return
      }
      const room = result.data
      setRooms((all) =>
        editing
          ? all.map((r) => (r.id === room.id ? room : r))
          : [...all, room],
      )
      toast.success(`${room.name} ${editing ? "updated" : "added"}`)
      setDraft(emptyDraft)
      setOpen(false)
    })

  const actions = (r: RoomView) =>
    canEdit && (
      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Edit ${r.name}`}
          onClick={() => startEdit(r)}
        >
          <Pencil />
        </Button>
        <DeleteButton
          what="room"
          name={r.name}
          size="icon"
          remove={async () => {
            const res = await deleteRoom({ id: r.id })
            if (res.ok) setRooms((all) => all.filter((x) => x.id !== r.id))
            return res
          }}
        />
      </div>
    )

  const groups: RoomType[] = ["Physical", "Online"]

  return (
    <>
      <PageHeader
        title="Rooms"
        description="Classrooms at the institute and online rooms with Zoom or Google Meet links."
        actions={
          <div className="flex items-center gap-2">
            {rooms.length > 0 && <ViewToggle view={view} onChange={setView} />}
            {canEdit && (
              <Button onClick={startAdd}>
                <Plus /> Add room
              </Button>
            )}
          </div>
        }
      />
      {rooms.length === 0 && (
        <EmptyState
          icon={DoorOpen}
          title="No rooms yet"
          description="Add your classrooms and online rooms; batches and the timetable use them."
        />
      )}
      {view === "list" && rooms.length > 0 && (
        <Card className="gap-0 overflow-hidden p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Room</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Location</TableHead>
                <TableHead className="text-right">Capacity</TableHead>
                <TableHead>Used by</TableHead>
                <TableHead className="w-24" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rooms.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium">{r.name}</TableCell>
                  <TableCell>
                    {r.type === "Online" ? "Online" : "In person"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {r.location}
                    {r.type === "Online" && !r.joinUrl && (
                      <span className="block text-xs text-warning">
                        No meeting link yet
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {r.capacity}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {r.batches.length ? r.batches.join(", ") : "—"}
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end">{actions(r)}</div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
      {view === "grid" &&
        groups
          .filter((type) => rooms.some((r) => r.type === type))
          .map((type) => (
            <section key={type} className="mb-6">
              <h2 className="mb-3 text-sm font-semibold tracking-wide text-muted-foreground uppercase">
                {type === "Physical" ? "In person" : "Online"}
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
                            {r.type === "Online" && !r.joinUrl && (
                              <p className="text-xs text-warning">
                                No meeting link yet
                              </p>
                            )}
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
                        <div className="flex items-center justify-between gap-2 border-t pt-2">
                          <p className="min-w-0 truncate text-xs text-muted-foreground">
                            {r.batches.length
                              ? `Used by ${r.batches.join(", ")}`
                              : "Not used by any batch"}
                          </p>
                          {actions(r)}
                        </div>
                      </Card>
                    )
                  })}
              </div>
            </section>
          ))}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editing ? `Edit ${draft.name || "room"}` : "Add room"}
            </DialogTitle>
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
            {draft.type === "Online" && (
              <Field>
                <FieldLabel htmlFor="room-link">Meeting link</FieldLabel>
                <Input
                  id="room-link"
                  type="url"
                  value={draft.joinUrl}
                  onChange={(e) =>
                    setDraft({ ...draft, joinUrl: e.target.value })
                  }
                  placeholder="https://zoom.us/j/…"
                />
                <FieldDescription>
                  Trainers and students join their classes in this room with it.
                </FieldDescription>
              </Field>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button disabled={!valid || saving} onClick={save}>
              {saving ? "Saving…" : editing ? "Save changes" : "Add room"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
