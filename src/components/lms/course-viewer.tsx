"use client"

import { useEffect, useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Download,
  ExternalLink,
  Lock,
  Package,
  PlayCircle,
  Radio,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { LessonNotes, type LessonNote } from "@/components/lms/lesson-notes"
import { LessonQA, type LessonQuestion } from "@/components/lms/lesson-qa"
import { LessonTypeIcon } from "@/components/lms/lesson-type-icon"
import {
  lessonLock,
  moduleProgress,
  type CourseMaterial,
  type Lesson,
} from "@/lib/lms-rules"
import { cn } from "@/lib/utils"
import { countOf } from "@/lib/format"
import { recordView, setLessonDone } from "@/server/modules/lms/actions"

/** Time on an open lesson is sent to the server once a minute. */
const TICK_SECONDS = 60

export function CourseViewer({
  modules,
  lessons,
  done: doneIds,
  seconds,
  quizzes,
  today,
  notes,
  questions,
  downloads,
}: {
  modules: string[]
  /** Published lessons in course order. */
  lessons: Lesson[]
  /** Lessons this student completed. */
  done: string[]
  /** Seconds this student spent per lesson. */
  seconds: Record<string, number>
  /** The quiz that finishes a lesson, where one does. */
  quizzes: Record<
    string,
    {
      titles: string[]
      passPercent: number
      best: number | null
      passed: boolean
    }
  >
  today: string
  notes: Record<string, LessonNote[]>
  questions: Record<string, LessonQuestion[]>
  downloads: CourseMaterial[]
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const doneSet = new Set(doneIds)
  const lockOf = (l: Lesson) => lessonLock(l, lessons, doneSet, today)
  const firstOpen =
    lessons.find((l) => !doneSet.has(l.id) && !lockOf(l).locked) ?? lessons[0]!
  const [currentId, setCurrentId] = useState(firstOpen.id)
  const [spent, setSpent] = useState(seconds)
  const index = Math.max(
    0,
    lessons.findIndex((l) => l.id === currentId),
  )
  const lesson = lessons[index]!
  const lock = lockOf(lesson)
  const pct = Math.round((doneSet.size / lessons.length) * 100)
  const isDone = doneSet.has(lesson.id)
  const progress = moduleProgress(lessons, doneSet)
  const timeRule = lesson.completeWhen === "Time spent" && lesson.minutes
  const quizRule = quizzes[lesson.id]
  const minutesSpent = Math.floor((spent[lesson.id] ?? 0) / 60)

  // Count time while an unlocked, unfinished lesson is open and visible.
  useEffect(() => {
    if (lock.locked || isDone) return
    const id = window.setInterval(() => {
      if (document.visibilityState !== "visible") return
      void recordView({ lessonId: lesson.id, seconds: TICK_SECONDS }).then(
        (r) => {
          if (r.ok) setSpent((s) => ({ ...s, [lesson.id]: r.data.seconds }))
        },
      )
    }, TICK_SECONDS * 1000)
    return () => window.clearInterval(id)
  }, [lesson.id, lock.locked, isDone])

  function toggle() {
    startTransition(async () => {
      const result = await setLessonDone({
        lessonId: lesson.id,
        done: !isDone,
      })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      if (result.data.done) toast.success("Lesson completed")
      router.refresh()
    })
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
      <Card className="h-fit gap-0 p-0 lg:sticky lg:top-20">
        <div className="border-b p-4">
          <div className="flex items-baseline justify-between text-sm">
            <span className="font-medium">Your progress</span>
            <span className="tabular-nums">{pct}%</span>
          </div>
          <Progress value={pct} className="mt-2" />
          <p className="mt-1.5 text-xs text-muted-foreground">
            {doneSet.size} of {countOf(lessons.length, "lesson")} completed
          </p>
        </div>
        <nav className="max-h-[60vh] overflow-y-auto p-2" aria-label="Lessons">
          {modules.map((m, u) => {
            const list = lessons.filter((l) => l.module === m)
            if (!list.length) return null
            const mp = progress.find((p) => p.module === m)
            return (
              <div key={m} className="mb-2">
                <p className="flex items-center justify-between gap-2 px-2 py-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  <span className="truncate">
                    {u + 1}. {m}
                  </span>
                  <span className="shrink-0 normal-case tabular-nums">
                    {mp?.done}/{mp?.total}
                  </span>
                </p>
                {list.map((l) => {
                  const ll = lockOf(l)
                  return (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => setCurrentId(l.id)}
                      aria-current={l.id === lesson.id ? "true" : undefined}
                      title={ll.reason}
                      className={cn(
                        "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-start text-sm hover:bg-muted",
                        l.id === lesson.id &&
                          "bg-wave-100 font-medium dark:bg-wave-400/15",
                        ll.locked && "text-muted-foreground",
                      )}
                    >
                      {ll.locked ? (
                        <Lock className="size-4 shrink-0" />
                      ) : doneSet.has(l.id) ? (
                        <CheckCircle2 className="size-4 shrink-0 text-success" />
                      ) : (
                        <Circle className="size-4 shrink-0 text-muted-foreground" />
                      )}
                      <span className="truncate">{l.title}</span>
                    </button>
                  )
                })}
              </div>
            )
          })}
        </nav>
      </Card>

      <div className="grid min-w-0 content-start gap-4">
        <Card>
          <CardContent className="grid gap-4">
            <div className="flex items-start gap-3">
              <LessonTypeIcon type={lesson.type} />
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">{lesson.module}</p>
                <h2 className="text-lg font-semibold">{lesson.title}</h2>
                <p className="text-xs text-muted-foreground">
                  {lesson.type} · {lesson.length}
                  {lesson.minutes ? ` · about ${lesson.minutes} min` : ""}
                </p>
              </div>
            </div>

            {lock.locked ? (
              <div className="flex items-center gap-3 rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
                <Lock className="size-5 shrink-0" />
                {lock.reason}
              </div>
            ) : (
              <LessonBody lesson={lesson} />
            )}

            {timeRule && !lock.locked && !isDone && (
              <p className="text-xs text-muted-foreground">
                Counts as done after {lesson.minutes} minutes on this lesson ·{" "}
                {Math.min(minutesSpent, lesson.minutes!)} so far
              </p>
            )}
            {quizRule && !lock.locked && !isDone && (
              <p className="text-xs text-muted-foreground">
                {quizRule.passed
                  ? "You passed the quiz. Mark the lesson as complete."
                  : `To finish this lesson, pass “${quizRule.titles.join("” or “")}” with ${quizRule.passPercent}% or more${
                      quizRule.best === null
                        ? ""
                        : ` (your best is ${quizRule.best}%)`
                    }. `}
                {!quizRule.passed && (
                  <Link href="/student/quizzes" className="underline">
                    Open your quizzes
                  </Link>
                )}
              </p>
            )}
          </CardContent>
        </Card>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button
            variant="outline"
            disabled={index === 0}
            onClick={() => setCurrentId(lessons[index - 1]!.id)}
          >
            <ChevronLeft className="rtl:rotate-180" /> Previous
          </Button>
          <Button
            variant={isDone ? "outline" : "default"}
            disabled={lock.locked || pending}
            onClick={toggle}
          >
            <CheckCircle2 /> {isDone ? "Completed — undo" : "Mark as complete"}
          </Button>
          <Button
            variant="outline"
            disabled={index === lessons.length - 1}
            onClick={() => setCurrentId(lessons[index + 1]!.id)}
          >
            Next <ChevronRight className="rtl:rotate-180" />
          </Button>
        </div>

        <Card>
          <CardContent>
            <Tabs defaultValue="notes">
              <TabsList className="mb-3">
                <TabsTrigger value="notes" className="px-3">
                  Notes
                </TabsTrigger>
                <TabsTrigger value="qa" className="px-3">
                  Q&amp;A
                </TabsTrigger>
                <TabsTrigger value="downloads" className="px-3">
                  Downloads
                </TabsTrigger>
              </TabsList>
              <TabsContent value="notes">
                <LessonNotes
                  key={lesson.id}
                  lessonId={lesson.id}
                  notes={notes[lesson.id] ?? []}
                  disabled={lock.locked}
                />
              </TabsContent>
              <TabsContent value="qa">
                <LessonQA
                  key={lesson.id}
                  lessonId={lesson.id}
                  items={questions[lesson.id] ?? []}
                />
              </TabsContent>
              <TabsContent value="downloads">
                {downloads.length ? (
                  <ul className="divide-y">
                    {downloads.map((d) => (
                      <li
                        key={d.id}
                        className="flex items-center gap-3 py-2 text-sm"
                      >
                        <span className="min-w-0 flex-1 truncate">
                          {d.title}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {d.size}
                        </span>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Download ${d.title}`}
                          nativeButton={false}
                          render={
                            <a
                              href={`/api/files/${d.fileKey}`}
                              target="_blank"
                              rel="noreferrer"
                            />
                          }
                        >
                          <Download />
                        </Button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No files shared on this course yet.
                  </p>
                )}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function Placeholder({
  icon: Icon,
  text,
  action,
}: {
  icon: typeof PlayCircle
  text: string
  action?: React.ReactNode
}) {
  return (
    <div className="grid aspect-video place-items-center rounded-xl bg-gradient-to-br from-navy-900 to-navy-700 p-4 text-white">
      <div className="grid place-items-center gap-3 text-center">
        <Icon className="size-14 text-wave-400" />
        <p className="max-w-sm text-sm text-white/70">{text}</p>
        {action}
      </div>
    </div>
  )
}

const external = (url: string | undefined, label: string) =>
  url ? (
    <Button
      className="bg-wave-400 text-navy-950 hover:bg-wave-400/90"
      nativeButton={false}
      render={<a href={url} target="_blank" rel="noreferrer" />}
    >
      <ExternalLink /> {label}
    </Button>
  ) : undefined

function LessonBody({ lesson }: { lesson: Lesson }) {
  switch (lesson.type) {
    case "Video":
      return lesson.url && /\.mp4($|\?)/i.test(lesson.url) ? (
        <video
          controls
          src={lesson.url}
          className="aspect-video w-full rounded-xl bg-black"
        />
      ) : (
        <Placeholder
          icon={PlayCircle}
          text="The video opens in a new tab."
          action={external(lesson.url, "Watch the video")}
        />
      )
    case "Audio":
      return lesson.url ? (
        <audio controls src={lesson.url} className="w-full" />
      ) : null
    case "Reading":
      return (
        <article className="max-w-prose text-sm leading-relaxed whitespace-pre-line">
          {lesson.body}
        </article>
      )
    case "File":
      return lesson.fileKey ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-dashed p-4">
          <p className="text-sm">{lesson.title}</p>
          <Button
            variant="outline"
            size="sm"
            nativeButton={false}
            render={
              <a
                href={`/api/files/${lesson.fileKey}`}
                target="_blank"
                rel="noreferrer"
              />
            }
          >
            <Download /> Open the file
          </Button>
        </div>
      ) : null
    case "Link":
      return external(lesson.url, "Open link") ?? null
    case "Embed":
      return (
        <Placeholder
          icon={ExternalLink}
          text="This activity opens in a new tab."
          action={external(lesson.url, "Open the activity")}
        />
      )
    case "Package":
      return (
        <Placeholder
          icon={Package}
          text="Interactive SCORM / H5P modules are coming later."
        />
      )
    case "Live":
      return (
        <Placeholder
          icon={Radio}
          text={
            lesson.length !== "—"
              ? `Live class: ${lesson.length}. Your trainer shares the joining link.`
              : "Live class. Your trainer shares the time and joining link."
          }
        />
      )
    case "Quiz":
      return (
        <Button
          className="w-fit"
          nativeButton={false}
          render={<Link href="/student/quizzes" />}
        >
          Open your quizzes
        </Button>
      )
    case "Assignment":
      return (
        <Button
          className="w-fit"
          nativeButton={false}
          render={<Link href="/student/assignments" />}
        >
          Open your assignments
        </Button>
      )
  }
}
