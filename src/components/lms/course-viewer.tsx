"use client"

import { useState, useSyncExternalStore } from "react"
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Download,
  ExternalLink,
  PlayCircle,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { LessonTypeIcon } from "@/components/lms/lesson-type-icon"
import type { Lesson } from "@/lib/mock/lms"
import { cn } from "@/lib/utils"

// Lesson progress is kept in this browser until the API stores it per student.
const STORAGE_KEY = "bo-lessons-done"
const listeners = new Set<() => void>()
const EMPTY = "[]"

function read() {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? EMPTY
  } catch {
    return EMPTY
  }
}

function write(ids: string[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ids))
  } catch {}
  listeners.forEach((l) => l())
}

function useCompleted(seed: string[]): string[] {
  const raw = useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    read,
    () => EMPTY,
  )
  const saved = JSON.parse(raw) as string[]
  return raw === EMPTY ? seed : saved
}

export function CourseViewer({
  modules,
  lessons,
  initiallyDone,
}: {
  modules: string[]
  lessons: Lesson[]
  /** Lessons already completed before this browser stored anything (mock history). */
  initiallyDone: string[]
}) {
  const done = useCompleted(initiallyDone)
  const firstOpen = lessons.find((l) => !done.includes(l.id)) ?? lessons[0]!
  const [currentId, setCurrentId] = useState(firstOpen.id)
  const index = lessons.findIndex((l) => l.id === currentId)
  const lesson = lessons[index]!
  const pct = Math.round((done.length / lessons.length) * 100)
  const isDone = done.includes(lesson.id)

  function toggle() {
    write(isDone ? done.filter((id) => id !== lesson.id) : [...done, lesson.id])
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
            {done.length} of {lessons.length} lessons completed
          </p>
        </div>
        <nav className="max-h-[60vh] overflow-y-auto p-2" aria-label="Lessons">
          {modules.map((m, u) => {
            const list = lessons.filter((l) => l.module === m)
            if (!list.length) return null
            return (
              <div key={m} className="mb-2">
                <p className="px-2 py-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  {u + 1}. {m}
                </p>
                {list.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setCurrentId(l.id)}
                    aria-current={l.id === currentId ? "true" : undefined}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted",
                      l.id === currentId &&
                        "bg-wave-100 font-medium dark:bg-wave-400/15",
                    )}
                  >
                    {done.includes(l.id) ? (
                      <CheckCircle2 className="size-4 shrink-0 text-success" />
                    ) : (
                      <Circle className="size-4 shrink-0 text-muted-foreground" />
                    )}
                    <span className="truncate">{l.title}</span>
                  </button>
                ))}
              </div>
            )
          })}
        </nav>
      </Card>

      <div className="grid content-start gap-4">
        <Card>
          <CardContent className="grid gap-4">
            <div className="flex items-start gap-3">
              <LessonTypeIcon type={lesson.type} />
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">{lesson.module}</p>
                <h2 className="text-lg font-semibold">{lesson.title}</h2>
                <p className="text-xs text-muted-foreground">
                  {lesson.type} · {lesson.length}
                </p>
              </div>
            </div>

            {lesson.type === "Video" && (
              <div className="grid aspect-video place-items-center rounded-xl bg-gradient-to-br from-navy-900 to-navy-700 text-white">
                <div className="grid place-items-center gap-2 text-center">
                  <PlayCircle className="size-14 text-wave-400" />
                  <p className="text-sm text-white/70">
                    Video player connects to the recording host in the backend
                    phase.
                  </p>
                </div>
              </div>
            )}
            {lesson.type === "Reading" && (
              <article className="max-w-prose space-y-3 text-sm leading-relaxed">
                <p>{lesson.body}</p>
                <p className="text-muted-foreground">
                  Tip: summarise each section in one sentence. Bring your two
                  questions to the next class.
                </p>
              </article>
            )}
            {lesson.type === "File" && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-dashed p-4">
                <p className="text-sm">
                  Slides and worked examples ({lesson.length})
                </p>
                <Button variant="outline" size="sm">
                  <Download /> Download
                </Button>
              </div>
            )}
            {lesson.type === "Link" && (
              <Button
                variant="outline"
                className="w-fit"
                nativeButton={false}
                render={
                  <a href={lesson.url} target="_blank" rel="noreferrer" />
                }
              >
                <ExternalLink /> Open link
              </Button>
            )}
          </CardContent>
        </Card>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button
            variant="outline"
            disabled={index === 0}
            onClick={() => setCurrentId(lessons[index - 1]!.id)}
          >
            <ChevronLeft /> Previous
          </Button>
          <Button variant={isDone ? "outline" : "default"} onClick={toggle}>
            <CheckCircle2 /> {isDone ? "Completed — undo" : "Mark as complete"}
          </Button>
          <Button
            variant="outline"
            disabled={index === lessons.length - 1}
            onClick={() => setCurrentId(lessons[index + 1]!.id)}
          >
            Next <ChevronRight />
          </Button>
        </div>
      </div>
    </div>
  )
}
