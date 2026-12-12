"use client"

import { useState } from "react"
import Link from "next/link"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useTimeZone } from "@/components/layout/time-zone-select"
import {
  addDays,
  formatDate,
  startOfWeek,
  weekdayIndex,
  zonedTime,
} from "@/lib/time"
import { cn } from "@/lib/utils"

export type CalendarType = "class" | "exam" | "event" | "holiday" | "deadline"

/** One entry on the shared calendar. */
export type CalendarItem = {
  id: string
  date: string
  start?: string
  end?: string
  title: string
  sub?: string
  type: CalendarType
  href?: string
  cancelled?: boolean
}

type View = "month" | "week" | "day"

const typeStyle: Record<
  CalendarType,
  { label: string; chip: string; dot: string }
> = {
  class: {
    label: "Classes",
    chip: "bg-wave-100 text-navy-800 dark:bg-wave-400/15 dark:text-wave-200",
    dot: "bg-ocean-500",
  },
  exam: {
    label: "Exams",
    chip: "bg-violet-100 text-violet-900 dark:bg-violet-400/15 dark:text-violet-200",
    dot: "bg-violet-500",
  },
  event: {
    label: "Events",
    chip: "bg-emerald-100 text-emerald-900 dark:bg-emerald-400/15 dark:text-emerald-200",
    dot: "bg-emerald-500",
  },
  holiday: {
    label: "Holidays",
    chip: "bg-rose-100 text-rose-900 dark:bg-rose-400/15 dark:text-rose-200",
    dot: "bg-rose-500",
  },
  deadline: {
    label: "Deadlines",
    chip: "bg-amber-100 text-amber-900 dark:bg-amber-400/15 dark:text-amber-200",
    dot: "bg-amber-500",
  },
}

const weekdayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

function monthStart(date: string) {
  return `${date.slice(0, 7)}-01`
}

function addMonths(date: string, n: number) {
  const d = new Date(`${monthStart(date)}T00:00:00Z`)
  d.setUTCMonth(d.getUTCMonth() + n)
  return d.toISOString().slice(0, 10)
}

export function CampusCalendar({
  items,
  today: TODAY,
}: {
  items: CalendarItem[]
  /** Campus date today ("YYYY-MM-DD"), from the server. */
  today: string
}) {
  const zone = useTimeZone()
  const [view, setView] = useState<View>("month")
  const [cursor, setCursor] = useState(TODAY)
  const [hidden, setHidden] = useState<CalendarType[]>([])

  const shown = items.filter((i) => !hidden.includes(i.type))
  const on = (date: string) => shown.filter((i) => i.date === date)
  const time = (i: CalendarItem) =>
    i.start
      ? `${zonedTime(i.date, i.start, zone)}${i.end ? `–${zonedTime(i.date, i.end, zone)}` : ""}`
      : "All day"

  function move(dir: -1 | 1) {
    setCursor((c) =>
      view === "month"
        ? addMonths(c, dir)
        : addDays(c, dir * (view === "week" ? 7 : 1)),
    )
  }

  const title =
    view === "month"
      ? formatDate(cursor, { month: "long", year: "numeric" })
      : view === "week"
        ? `${formatDate(startOfWeek(cursor), { day: "numeric", month: "short" })} – ${formatDate(addDays(startOfWeek(cursor), 6), { day: "numeric", month: "short", year: "numeric" })}`
        : formatDate(cursor, {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
          })

  return (
    <div className="grid gap-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Previous"
            onClick={() => move(-1)}
          >
            <ChevronLeft />
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Next"
            onClick={() => move(1)}
          >
            <ChevronRight />
          </Button>
          <Button variant="outline" size="sm" onClick={() => setCursor(TODAY)}>
            Today
          </Button>
          <h2 className="ml-2 text-lg font-semibold">{title}</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
          {(Object.keys(typeStyle) as CalendarType[]).map((t) => {
            const off = hidden.includes(t)
            return (
              <button
                key={t}
                type="button"
                aria-pressed={!off}
                onClick={() =>
                  setHidden((h) => (off ? h.filter((x) => x !== t) : [...h, t]))
                }
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-opacity",
                  off && "opacity-40",
                )}
              >
                <span className={cn("size-2 rounded-full", typeStyle[t].dot)} />{" "}
                {typeStyle[t].label}
              </button>
            )
          })}
          <Tabs value={view} onValueChange={(v) => setView(v as View)}>
            <TabsList>
              <TabsTrigger value="month" className="px-3">
                Month
              </TabsTrigger>
              <TabsTrigger value="week" className="px-3">
                Week
              </TabsTrigger>
              <TabsTrigger value="day" className="px-3">
                Day
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      </div>

      {view === "month" && (
        <MonthView
          cursor={cursor}
          today={TODAY}
          on={on}
          onPick={(d) => {
            setCursor(d)
            setView("day")
          }}
        />
      )}

      {view === "week" && (
        <Card className="gap-0 overflow-x-auto p-0">
          <div className="grid min-w-[840px] grid-cols-7 divide-x">
            {Array.from({ length: 7 }, (_, i) =>
              addDays(startOfWeek(cursor), i),
            ).map((d) => (
              <div key={d} className="min-h-80">
                <button
                  type="button"
                  onClick={() => {
                    setCursor(d)
                    setView("day")
                  }}
                  className={cn(
                    "w-full border-b px-2 py-2 text-left hover:bg-muted/50",
                    d === TODAY && "bg-wave-100 dark:bg-wave-400/15",
                  )}
                >
                  <span className="text-xs font-semibold text-muted-foreground uppercase">
                    {weekdayNames[weekdayIndex(d)]}
                  </span>
                  <span className="ml-1.5 text-sm font-medium">
                    {Number(d.slice(8))}
                  </span>
                </button>
                <div className="grid gap-1.5 p-1.5">
                  {on(d).map((i) => (
                    <ItemChip key={i.id} item={i} time={time(i)} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {view === "day" && (
        <Card className="gap-0 p-0">
          {on(cursor).length ? (
            <ul className="divide-y">
              {on(cursor).map((i) => {
                const body = (
                  <div className="flex items-start gap-4 px-4 py-3">
                    <span className="w-28 shrink-0 text-sm font-medium text-navy-700 tabular-nums dark:text-wave-400">
                      {time(i)}
                    </span>
                    <span
                      className={cn(
                        "mt-1.5 size-2.5 shrink-0 rounded-full",
                        typeStyle[i.type].dot,
                      )}
                    />
                    <div className="min-w-0">
                      <p
                        className={cn(
                          "text-sm font-medium",
                          i.cancelled && "line-through opacity-60",
                        )}
                      >
                        {i.title}
                      </p>
                      {i.sub && (
                        <p className="text-xs text-muted-foreground">{i.sub}</p>
                      )}
                    </div>
                    {i.cancelled && (
                      <span className="ml-auto text-xs font-medium text-destructive">
                        Cancelled
                      </span>
                    )}
                  </div>
                )
                return (
                  <li key={i.id}>
                    {i.href ? (
                      <Link href={i.href} className="block hover:bg-muted/50">
                        {body}
                      </Link>
                    ) : (
                      body
                    )}
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="p-10 text-center text-sm text-muted-foreground">
              Nothing scheduled on this day.
            </p>
          )}
        </Card>
      )}
    </div>
  )
}

function ItemChip({ item, time }: { item: CalendarItem; time?: string }) {
  const cls = cn(
    "block truncate rounded-md px-1.5 py-1 text-[11px] leading-tight font-medium",
    typeStyle[item.type].chip,
    item.cancelled && "line-through opacity-60",
  )
  const content = (
    <>
      {time && (
        <span className="mr-1 tabular-nums opacity-75">
          {time.split("–")[0]}
        </span>
      )}
      {item.title}
    </>
  )
  return item.href ? (
    <Link
      href={item.href}
      className={cls}
      title={`${item.title}${item.sub ? ` — ${item.sub}` : ""}`}
    >
      {content}
    </Link>
  ) : (
    <span
      className={cls}
      title={`${item.title}${item.sub ? ` — ${item.sub}` : ""}`}
    >
      {content}
    </span>
  )
}

function MonthView({
  cursor,
  today: TODAY,
  on,
  onPick,
}: {
  cursor: string
  today: string
  on: (date: string) => CalendarItem[]
  onPick: (date: string) => void
}) {
  const zone = useTimeZone()
  const first = monthStart(cursor)
  const gridStart = startOfWeek(first)
  const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i))
  const month = cursor.slice(0, 7)

  return (
    <Card className="gap-0 overflow-x-auto p-0">
      <div className="grid min-w-[760px] grid-cols-7">
        {weekdayNames.map((d) => (
          <div
            key={d}
            className="border-b bg-muted/50 px-2 py-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase"
          >
            {d}
          </div>
        ))}
        {days.map((d, i) => {
          const list = on(d)
          const inMonth = d.slice(0, 7) === month
          return (
            <div
              key={d}
              className={cn(
                "min-h-28 border-b p-1.5",
                i % 7 !== 0 && "border-l",
                !inMonth && "bg-muted/30",
                list.some((x) => x.type === "holiday") &&
                  "bg-rose-50/60 dark:bg-rose-400/5",
              )}
            >
              <button
                type="button"
                onClick={() => onPick(d)}
                className={cn(
                  "mb-1 grid size-6 place-items-center rounded-full text-xs font-medium hover:bg-muted",
                  !inMonth && "text-muted-foreground",
                  d === TODAY &&
                    "bg-primary text-primary-foreground hover:bg-primary",
                )}
                aria-label={`Open ${d}`}
              >
                {Number(d.slice(8))}
              </button>
              <div className="grid gap-1">
                {list.slice(0, 3).map((item) => (
                  <ItemChip
                    key={item.id}
                    item={item}
                    time={
                      item.start
                        ? zonedTime(item.date, item.start, zone)
                        : undefined
                    }
                  />
                ))}
                {list.length > 3 && (
                  <button
                    type="button"
                    onClick={() => onPick(d)}
                    className="text-left text-[11px] font-medium text-muted-foreground hover:text-foreground"
                  >
                    +{list.length - 3} more
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </Card>
  )
}
