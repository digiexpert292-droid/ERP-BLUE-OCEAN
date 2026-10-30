"use client"

import { useRef, useState } from "react"
import {
  ArrowDown,
  ArrowUp,
  ChevronRight,
  Download,
  FileUp,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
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
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { LessonTypeIcon } from "@/components/lms/lesson-type-icon"
import type { Lesson, LessonType, Resource } from "@/lib/mock/lms"
import { formatDate } from "@/lib/time"

type CourseOption = { id: string; name: string; units: string[] }

type ContentBuilderProps = {
  courses: CourseOption[]
  lessons: Lesson[]
  resources: Resource[]
  /** Trainer switch "Add lessons and upload materials"; off shows read-only content. */
  canEdit?: boolean
}

const lessonTypes: LessonType[] = ["Video", "Reading", "File", "Link"]

type Draft = {
  id?: string
  module: string
  title: string
  type: LessonType
  length: string
  url: string
  body: string
}

export function ContentBuilder({
  courses,
  lessons: initial,
  resources: initialResources,
  canEdit = true,
}: ContentBuilderProps) {
  const [courseId, setCourseId] = useState(courses[0]!.id)
  const [lessons, setLessons] = useState(initial)
  const [resources, setResources] = useState(initialResources)
  const [draft, setDraft] = useState<Draft | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const course = courses.find((c) => c.id === courseId)!
  const courseLessons = lessons.filter((l) => l.courseId === courseId)
  const courseResources = resources.filter((r) => r.courseId === courseId)
  const items = courses.map((c) => ({ value: c.id, label: c.name }))
  const published = courseLessons.filter((l) => l.published).length

  function move(lesson: Lesson, dir: -1 | 1) {
    setLessons((all) => {
      const inModule = all.filter(
        (l) => l.courseId === courseId && l.module === lesson.module,
      )
      const i = inModule.findIndex((l) => l.id === lesson.id)
      const other = inModule[i + dir]
      if (!other) return all
      const a = all.indexOf(lesson)
      const b = all.indexOf(other)
      const next = [...all]
      ;[next[a], next[b]] = [next[b]!, next[a]!]
      return next
    })
  }

  function save() {
    if (!draft || draft.title.trim().length < 3) return
    if (draft.id) {
      setLessons((all) =>
        all.map((l) =>
          l.id === draft.id ? { ...l, ...draft, title: draft.title.trim() } : l,
        ),
      )
      toast.success("Lesson updated")
    } else {
      setLessons((all) => [
        ...all,
        {
          id: `${courseId}-new-${all.length}`,
          courseId,
          module: draft.module,
          title: draft.title.trim(),
          type: draft.type,
          length: draft.length || "—",
          url: draft.url || undefined,
          body: draft.body || undefined,
          published: false,
          completion: 0,
        },
      ])
      toast.success("Lesson added as a draft", {
        description: "Publish it when it is ready for students.",
      })
    }
    setDraft(null)
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Select
          value={courseId}
          items={items}
          onValueChange={(v) => v && setCourseId(v)}
        >
          <SelectTrigger className="h-9 min-w-72" aria-label="Course">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {items.map((i) => (
              <SelectItem key={i.value} value={i.value}>
                {i.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-sm text-muted-foreground">
          {course.units.length} modules · {courseLessons.length} lessons ·{" "}
          {published} published
        </p>
      </div>

      <Tabs defaultValue="content">
        <TabsList className="mb-3">
          <TabsTrigger value="content" className="px-3">
            Content
          </TabsTrigger>
          <TabsTrigger value="library" className="px-3">
            Resource library
          </TabsTrigger>
        </TabsList>

        <TabsContent value="content" className="grid gap-3">
          {!canEdit && (
            <p className="rounded-lg bg-muted/60 p-3 text-sm text-muted-foreground">
              You can view this content. Adding lessons is switched off for your
              account.
            </p>
          )}
          {course.units.map((unit, u) => {
            const list = courseLessons.filter((l) => l.module === unit)
            return (
              <Collapsible key={unit} defaultOpen={u === 0}>
                <Card className="gap-0 overflow-hidden p-0">
                  <div className="flex items-center gap-3 px-4 py-3">
                    <CollapsibleTrigger className="group flex min-w-0 flex-1 items-center gap-3 text-left">
                      <ChevronRight className="size-4 shrink-0 transition-transform group-data-[panel-open]:rotate-90" />
                      <span className="grid size-7 shrink-0 place-items-center rounded-md bg-navy-700 text-xs font-semibold text-white dark:bg-wave-400 dark:text-navy-950">
                        {u + 1}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate font-medium">
                          {unit}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {list.length} lessons
                        </span>
                      </span>
                    </CollapsibleTrigger>
                    {canEdit && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          setDraft({
                            module: unit,
                            title: "",
                            type: "Video",
                            length: "",
                            url: "",
                            body: "",
                          })
                        }
                      >
                        <Plus /> Lesson
                      </Button>
                    )}
                  </div>
                  <CollapsibleContent>
                    <ul className="divide-y border-t">
                      {list.map((l, i) => (
                        <li
                          key={l.id}
                          className="flex items-center gap-3 px-4 py-2.5"
                        >
                          <LessonTypeIcon type={l.type} />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium">
                              {l.title}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {l.type} · {l.length} · {l.completion}% completed
                            </p>
                          </div>
                          {canEdit ? (
                            <div className="flex items-center gap-1">
                              <label className="mr-2 flex items-center gap-2 text-xs text-muted-foreground">
                                <Switch
                                  size="sm"
                                  checked={l.published}
                                  onCheckedChange={(on) =>
                                    setLessons((all) =>
                                      all.map((x) =>
                                        x.id === l.id
                                          ? { ...x, published: on }
                                          : x,
                                      ),
                                    )
                                  }
                                  aria-label={`Publish ${l.title}`}
                                />
                                <span className="hidden sm:inline">
                                  {l.published ? "Published" : "Draft"}
                                </span>
                              </label>
                              <Button
                                size="icon-sm"
                                variant="ghost"
                                aria-label="Move up"
                                disabled={i === 0}
                                onClick={() => move(l, -1)}
                              >
                                <ArrowUp />
                              </Button>
                              <Button
                                size="icon-sm"
                                variant="ghost"
                                aria-label="Move down"
                                disabled={i === list.length - 1}
                                onClick={() => move(l, 1)}
                              >
                                <ArrowDown />
                              </Button>
                              <Button
                                size="icon-sm"
                                variant="ghost"
                                aria-label="Edit lesson"
                                onClick={() =>
                                  setDraft({
                                    id: l.id,
                                    module: l.module,
                                    title: l.title,
                                    type: l.type,
                                    length: l.length,
                                    url: l.url ?? "",
                                    body: l.body ?? "",
                                  })
                                }
                              >
                                <Pencil />
                              </Button>
                              <Button
                                size="icon-sm"
                                variant="ghost"
                                aria-label="Delete lesson"
                                onClick={() => {
                                  setLessons((all) =>
                                    all.filter((x) => x.id !== l.id),
                                  )
                                  toast.success("Lesson removed")
                                }}
                              >
                                <Trash2 />
                              </Button>
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              {l.published ? "Published" : "Draft"}
                            </span>
                          )}
                        </li>
                      ))}
                      {!list.length && (
                        <li className="px-4 py-4 text-sm text-muted-foreground">
                          No lessons yet.
                        </li>
                      )}
                    </ul>
                  </CollapsibleContent>
                </Card>
              </Collapsible>
            )
          })}
        </TabsContent>

        <TabsContent value="library">
          <Card className="gap-0 p-0">
            <div className="flex items-center justify-between gap-3 border-b p-4">
              <p className="text-sm text-muted-foreground">
                Shared files for everyone on this course: slides, handbooks,
                past papers.
              </p>
              {canEdit && (
                <>
                  <Button size="sm" onClick={() => fileRef.current?.click()}>
                    <FileUp /> Upload
                  </Button>
                  <input
                    ref={fileRef}
                    type="file"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      if (!f) return
                      setResources((r) => [
                        {
                          id: `up-${r.length}`,
                          courseId,
                          title: f.name,
                          kind: "Slides",
                          size: `${Math.max(1, Math.round(f.size / 1024))} KB`,
                          updated: new Date().toISOString().slice(0, 10),
                        },
                        ...r,
                      ])
                      toast.success(`${f.name} uploaded`, {
                        description:
                          "Stored in the browser only until the backend exists.",
                      })
                      e.target.value = ""
                    }}
                  />
                </>
              )}
            </div>
            <ul className="divide-y">
              {courseResources.map((r) => (
                <li key={r.id} className="flex items-center gap-3 px-4 py-3">
                  <LessonTypeIcon type="File" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{r.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {r.kind} · {r.size} · updated {formatDate(r.updated)}
                    </p>
                  </div>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label={`Download ${r.title}`}
                  >
                    <Download />
                  </Button>
                </li>
              ))}
            </ul>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={!!draft} onOpenChange={(o) => !o && setDraft(null)}>
        <DialogContent className="sm:max-w-lg">
          {draft && (
            <>
              <DialogHeader>
                <DialogTitle>
                  {draft.id ? "Edit lesson" : "Add lesson"}
                </DialogTitle>
                <DialogDescription>{draft.module}</DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field className="sm:col-span-2">
                  <FieldLabel htmlFor="ls-title">Title</FieldLabel>
                  <Input
                    id="ls-title"
                    value={draft.title}
                    onChange={(e) =>
                      setDraft({ ...draft, title: e.target.value })
                    }
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="ls-type">Type</FieldLabel>
                  <Select
                    value={draft.type}
                    items={lessonTypes.map((t) => ({ value: t, label: t }))}
                    onValueChange={(v) =>
                      v && setDraft({ ...draft, type: v as LessonType })
                    }
                  >
                    <SelectTrigger id="ls-type" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {lessonTypes.map((t) => (
                        <SelectItem key={t} value={t}>
                          {t}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field>
                  <FieldLabel htmlFor="ls-length">
                    {draft.type === "File" ? "File size" : "Length"}
                  </FieldLabel>
                  <Input
                    id="ls-length"
                    value={draft.length}
                    placeholder={draft.type === "File" ? "2 MB" : "15 min"}
                    onChange={(e) =>
                      setDraft({ ...draft, length: e.target.value })
                    }
                  />
                </Field>
                {(draft.type === "Video" || draft.type === "Link") && (
                  <Field className="sm:col-span-2">
                    <FieldLabel htmlFor="ls-url">
                      {draft.type === "Video" ? "Video URL" : "Link"}
                    </FieldLabel>
                    <Input
                      id="ls-url"
                      type="url"
                      value={draft.url}
                      placeholder="https://"
                      onChange={(e) =>
                        setDraft({ ...draft, url: e.target.value })
                      }
                    />
                  </Field>
                )}
                {draft.type === "Reading" && (
                  <Field className="sm:col-span-2">
                    <FieldLabel htmlFor="ls-body">Reading text</FieldLabel>
                    <Textarea
                      id="ls-body"
                      rows={5}
                      value={draft.body}
                      onChange={(e) =>
                        setDraft({ ...draft, body: e.target.value })
                      }
                    />
                  </Field>
                )}
                {draft.type === "File" && (
                  <Field className="sm:col-span-2">
                    <FieldLabel htmlFor="ls-file">File</FieldLabel>
                    <Input id="ls-file" type="file" />
                  </Field>
                )}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setDraft(null)}>
                  Cancel
                </Button>
                <Button disabled={draft.title.trim().length < 3} onClick={save}>
                  {draft.id ? "Save lesson" : "Add lesson"}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
