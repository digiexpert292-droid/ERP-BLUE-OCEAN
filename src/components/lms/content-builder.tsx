"use client"

import { useRef, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import {
  ArrowDown,
  ArrowUp,
  ChevronRight,
  Download,
  FileUp,
  Pencil,
  Plus,
  Settings2,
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
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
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
import {
  LessonSettingsSheet,
  ruleSummary,
} from "@/components/lms/lesson-settings-sheet"
import { DeleteButton } from "@/components/shared/delete-button"
import { LessonTypeIcon } from "@/components/lms/lesson-type-icon"
import {
  LessonQuestionsInbox,
  type InboxQuestion,
} from "@/components/lms/lesson-questions-inbox"
import {
  lessonTypes,
  materialKinds,
  type CourseMaterial,
  type Lesson,
  type LessonType,
  type MaterialKind,
} from "@/lib/lms-rules"
import { formatDate } from "@/lib/time"
import { countOf } from "@/lib/format"
import {
  deleteLesson,
  deleteMaterial,
  moveLesson,
  saveLesson,
  saveLessonRule,
  setLessonPublished,
  uploadLessonFile,
  uploadMaterial,
} from "@/server/modules/lms/actions"

type CourseOption = { id: string; name: string; units: string[] }

type ContentBuilderProps = {
  courses: CourseOption[]
  lessons: Lesson[]
  materials: CourseMaterial[]
  /** Students' questions on the lessons, with the course each belongs to. */
  questions: (InboxQuestion & { courseId: string })[]
  /** Admins, and trainers with "Add lessons and upload materials" on. */
  canEdit: boolean
  /** Quizzes that can finish a lesson. */
  quizzes: { id: string; courseId: string; label: string }[]
  /** Media library files a File lesson can use. */
  libraryFiles: { key: string; label: string }[]
}

/** Lesson types that point at a web address. */
const urlTypes: LessonType[] = ["Video", "Link", "Audio", "Embed"]
/** SCORM / H5P packages come later; every other type can be added now. */
const addableTypes = lessonTypes.filter((t) => t !== "Package")

type Draft = {
  id?: string
  module: string
  title: string
  type: LessonType
  length: string
  url: string
  body: string
  fileKey: string
  file: File | null
}

const fileUrl = (key: string) => `/api/files/${key}`
/** The readable part of a stored key: "<id>-<name>" → name. */
const fileName = (key: string) =>
  key
    .split("/")
    .pop()!
    .replace(/^[a-z0-9]+-/i, "")

export function ContentBuilder({
  courses,
  lessons,
  materials,
  questions,
  canEdit,
  quizzes,
  libraryFiles,
}: ContentBuilderProps) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [courseId, setCourseId] = useState(courses[0]!.id)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [settingsFor, setSettingsFor] = useState<Lesson | null>(null)
  const [kind, setKind] = useState<MaterialKind>("Slides")
  const fileRef = useRef<HTMLInputElement>(null)

  const course = courses.find((c) => c.id === courseId) ?? courses[0]!
  const courseLessons = lessons.filter((l) => l.courseId === course.id)
  const courseMaterials = materials.filter((m) => m.courseId === course.id)
  const courseQuestions = questions.filter((q) => q.courseId === course.id)
  const unanswered = courseQuestions.filter((q) => !q.answer).length
  const items = courses.map((c) => ({ value: c.id, label: c.name }))
  const published = courseLessons.filter((l) => l.published).length

  /** Runs a save, shows its result and reloads the page data. */
  function run<T>(
    action: () => Promise<{ ok: true; data: T } | { ok: false; error: string }>,
    success: string | ((data: T) => string),
    after?: () => void,
  ) {
    startTransition(async () => {
      const result = await action()
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      toast.success(
        typeof success === "string" ? success : success(result.data),
      )
      after?.()
      router.refresh()
    })
  }

  function save() {
    if (!draft || draft.title.trim().length < 3) return
    const current = draft
    startTransition(async () => {
      let fileKey = current.fileKey
      if (current.type === "File" && current.file) {
        const form = new FormData()
        form.set("courseId", course.id)
        form.set("file", current.file)
        const uploaded = await uploadLessonFile(form)
        if (!uploaded.ok) {
          toast.error(uploaded.error)
          return
        }
        fileKey = uploaded.data.key
      }
      const result = await saveLesson({
        id: current.id,
        courseId: course.id,
        module: current.module,
        title: current.title,
        type: current.type,
        duration: current.length === "—" ? "" : current.length,
        url: current.url,
        body: current.body,
        fileKey,
      })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      toast.success(
        result.data.created ? "Lesson added as a draft" : "Lesson updated",
        result.data.created
          ? { description: "Publish it when it is ready for students." }
          : undefined,
      )
      setDraft(null)
      router.refresh()
    })
  }

  function upload(file: File) {
    const form = new FormData()
    form.set("courseId", course.id)
    form.set("kind", kind)
    form.set("file", file)
    run(
      () => uploadMaterial(form),
      (d) => `${d.title} uploaded`,
    )
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Select
          value={course.id}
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
          {countOf(course.units.length, "module")} ·{" "}
          {countOf(courseLessons.length, "lesson")} · {published} published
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
          <TabsTrigger value="questions" className="px-3">
            Questions{unanswered ? ` (${unanswered})` : ""}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="content" className="grid gap-3">
          {!canEdit && (
            <p className="rounded-lg bg-muted/60 p-3 text-sm text-muted-foreground">
              You can view this content. Adding lessons is switched off for your
              account.
            </p>
          )}
          {!course.units.length && (
            <p className="rounded-lg bg-muted/60 p-3 text-sm text-muted-foreground">
              This course has no units yet. Add its units under Academics →
              Courses; each unit becomes a module here.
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
                          {countOf(list.length, "lesson")}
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
                            fileKey: "",
                            file: null,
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
                            {ruleSummary(l, courseLessons).length > 0 && (
                              <p className="mt-1 flex flex-wrap gap-1">
                                {ruleSummary(l, courseLessons).map((r) => (
                                  <span
                                    key={r}
                                    className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground"
                                  >
                                    {r}
                                  </span>
                                ))}
                              </p>
                            )}
                          </div>
                          {canEdit ? (
                            <div className="flex items-center gap-1">
                              <label className="mr-2 flex items-center gap-2 text-xs text-muted-foreground">
                                <Switch
                                  size="sm"
                                  checked={l.published}
                                  disabled={pending}
                                  onCheckedChange={(on) =>
                                    run(
                                      () =>
                                        setLessonPublished({
                                          id: l.id,
                                          published: on,
                                        }),
                                      on
                                        ? "Lesson published"
                                        : "Lesson unpublished",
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
                                disabled={i === 0 || pending}
                                onClick={() =>
                                  run(
                                    () =>
                                      moveLesson({ id: l.id, direction: "up" }),
                                    "Lesson moved up",
                                  )
                                }
                              >
                                <ArrowUp />
                              </Button>
                              <Button
                                size="icon-sm"
                                variant="ghost"
                                aria-label="Move down"
                                disabled={i === list.length - 1 || pending}
                                onClick={() =>
                                  run(
                                    () =>
                                      moveLesson({
                                        id: l.id,
                                        direction: "down",
                                      }),
                                    "Lesson moved down",
                                  )
                                }
                              >
                                <ArrowDown />
                              </Button>
                              <Button
                                size="icon-sm"
                                variant="ghost"
                                aria-label="Lesson settings"
                                onClick={() => setSettingsFor(l)}
                              >
                                <Settings2 />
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
                                    fileKey: l.fileKey ?? "",
                                    file: null,
                                  })
                                }
                              >
                                <Pencil />
                              </Button>
                              <DeleteButton
                                what="lesson"
                                name={l.title}
                                size="icon"
                                disabled={pending}
                                remove={() => deleteLesson({ id: l.id })}
                                note="This can't be undone. A lesson students have started can't be deleted; unpublish it instead."
                              />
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

        <TabsContent value="questions">
          <LessonQuestionsInbox
            questions={courseQuestions}
            canAnswer={canEdit}
          />
        </TabsContent>

        <TabsContent value="library">
          <Card className="gap-0 p-0">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
              <p className="text-sm text-muted-foreground">
                Shared files for everyone on this course: slides, handbooks,
                past papers. Up to 4 MB each; share videos as a link.
              </p>
              {canEdit && (
                <div className="flex items-center gap-2">
                  <Select
                    value={kind}
                    items={materialKinds.map((k) => ({ value: k, label: k }))}
                    onValueChange={(v) => v && setKind(v as MaterialKind)}
                  >
                    <SelectTrigger className="h-8 w-32" aria-label="File kind">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {materialKinds.map((k) => (
                        <SelectItem key={k} value={k}>
                          {k}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    size="sm"
                    disabled={pending}
                    onClick={() => fileRef.current?.click()}
                  >
                    <FileUp /> Upload
                  </Button>
                  <input
                    ref={fileRef}
                    type="file"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      if (f) upload(f)
                      e.target.value = ""
                    }}
                  />
                </div>
              )}
            </div>
            <ul className="divide-y">
              {courseMaterials.map((m) => (
                <li key={m.id} className="flex items-center gap-3 px-4 py-3">
                  <LessonTypeIcon type="File" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{m.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {m.kind} · {m.size} · uploaded {formatDate(m.updated)}
                    </p>
                  </div>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label={`Download ${m.title}`}
                    nativeButton={false}
                    render={
                      <a
                        href={fileUrl(m.fileKey)}
                        target="_blank"
                        rel="noreferrer"
                      />
                    }
                  >
                    <Download />
                  </Button>
                  {canEdit && (
                    <DeleteButton
                      what="file"
                      name={m.title}
                      size="icon"
                      disabled={pending}
                      remove={() => deleteMaterial({ id: m.id })}
                      note="Students can no longer open it. This can't be undone."
                    />
                  )}
                </li>
              ))}
              {!courseMaterials.length && (
                <li className="px-4 py-6 text-sm text-muted-foreground">
                  No files yet.
                </li>
              )}
            </ul>
          </Card>
        </TabsContent>
      </Tabs>

      <LessonSettingsSheet
        lesson={settingsFor}
        earlier={
          settingsFor
            ? courseLessons.slice(
                0,
                courseLessons.findIndex((x) => x.id === settingsFor.id),
              )
            : []
        }
        quizzes={quizzes.filter((q) => q.courseId === course.id)}
        onClose={() => setSettingsFor(null)}
        onSave={(id, settings) =>
          run(
            () =>
              saveLessonRule({
                lessonId: id,
                release: settings.release?.kind ?? "Immediately",
                releaseDate:
                  settings.release?.kind === "On date"
                    ? settings.release.date
                    : "",
                prerequisiteIds: settings.prerequisiteIds ?? [],
                minutes: settings.minutes ?? null,
                completeWhen: settings.completeWhen ?? "Viewed",
                quizIds: settings.quizIds ?? [],
              }),
            "Lesson settings saved",
            () => setSettingsFor(null),
          )
        }
      />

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
                    items={addableTypes.map((t) => ({ value: t, label: t }))}
                    onValueChange={(v) =>
                      v && setDraft({ ...draft, type: v as LessonType })
                    }
                  >
                    <SelectTrigger id="ls-type" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {addableTypes.map((t) => (
                        <SelectItem key={t} value={t}>
                          {t}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FieldDescription>
                    SCORM / H5P packages are coming later.
                  </FieldDescription>
                </Field>
                <Field>
                  <FieldLabel htmlFor="ls-length">
                    {draft.type === "Live" ? "Date and time" : "Length"}
                  </FieldLabel>
                  <Input
                    id="ls-length"
                    value={draft.length === "—" ? "" : draft.length}
                    maxLength={20}
                    placeholder={draft.type === "File" ? "12 pages" : "15 min"}
                    onChange={(e) =>
                      setDraft({ ...draft, length: e.target.value })
                    }
                  />
                </Field>
                {urlTypes.includes(draft.type) && (
                  <Field className="sm:col-span-2">
                    <FieldLabel htmlFor="ls-url">
                      {draft.type === "Link" ? "Link" : `${draft.type} URL`}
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
                    {draft.fileKey && !draft.file && (
                      <a
                        href={fileUrl(draft.fileKey)}
                        target="_blank"
                        rel="noreferrer"
                        className="truncate text-sm text-navy-700 underline dark:text-wave-400"
                      >
                        {fileName(draft.fileKey)}
                      </a>
                    )}
                    <Input
                      id="ls-file"
                      type="file"
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          file: e.target.files?.[0] ?? null,
                        })
                      }
                    />
                    {libraryFiles.length > 0 && (
                      <Select
                        value={
                          !draft.file &&
                          libraryFiles.some((f) => f.key === draft.fileKey)
                            ? draft.fileKey
                            : null
                        }
                        items={libraryFiles.map((f) => ({
                          value: f.key,
                          label: f.label,
                        }))}
                        onValueChange={(v) =>
                          v &&
                          setDraft({ ...draft, fileKey: String(v), file: null })
                        }
                      >
                        <SelectTrigger
                          aria-label="From the media library"
                          className="w-full"
                        >
                          <SelectValue placeholder="Or choose from the media library" />
                        </SelectTrigger>
                        <SelectContent>
                          {libraryFiles.map((f) => (
                            <SelectItem key={f.key} value={f.key}>
                              {f.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                    <FieldDescription>
                      PDF, Office, image, ZIP or text — up to 4 MB. Add videos
                      as a Video lesson with a link.
                    </FieldDescription>
                  </Field>
                )}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setDraft(null)}>
                  Cancel
                </Button>
                <Button
                  disabled={
                    draft.title.trim().length < 3 ||
                    pending ||
                    (draft.type === "File" && !draft.file && !draft.fileKey)
                  }
                  onClick={save}
                >
                  {pending
                    ? "Saving…"
                    : draft.id
                      ? "Save lesson"
                      : "Add lesson"}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
