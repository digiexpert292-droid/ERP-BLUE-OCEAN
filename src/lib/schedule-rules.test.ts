import { describe, expect, it } from "vitest"
import {
  attendanceRate,
  findClashes,
  sessionDates,
  timesInOrder,
  weekdayFor,
  type SlotLike,
} from "./schedule-rules"

const slot = (over: Partial<SlotLike> = {}): SlotLike => ({
  id: "s1",
  batchId: "b1",
  day: "Mon",
  start: "09:00",
  end: "11:00",
  roomId: "lab-2",
  roomName: "Lab 2",
  roomOnline: false,
  trainerIds: ["t1"],
  label: "C1 · Mon 09:00–11:00",
  ...over,
})

describe("findClashes", () => {
  it("finds a batch, room and trainer clash for an overlapping class", () => {
    const clashes = findClashes(
      slot({ id: undefined, batchId: "b2", start: "10:00", end: "12:00" }),
      [slot({ trainers: ["Ali Raza"] })],
    )
    expect(clashes).toEqual([
      {
        kind: "Room",
        detail: "Room not available: Lab 2 is in use (C1 · Mon 09:00–11:00)",
      },
      {
        kind: "Trainer",
        detail:
          "Trainer not available: Ali Raza is teaching (C1 · Mon 09:00–11:00)",
      },
    ])
    expect(
      findClashes(slot({ id: undefined, start: "10:00", end: "12:00" }), [
        slot(),
      ]),
    ).toEqual([
      {
        kind: "Batch",
        detail:
          "Time not available: this batch already has a class (C1 · Mon 09:00–11:00)",
      },
    ])
  })

  it("allows back-to-back classes, other days and the slot itself", () => {
    expect(
      findClashes(slot({ id: "s2", start: "11:00", end: "13:00" }), [slot()]),
    ).toEqual([])
    expect(findClashes(slot({ id: "s2", day: "Tue" }), [slot()])).toEqual([])
    expect(findClashes(slot(), [slot()])).toEqual([])
  })

  it("never clashes on an online room", () => {
    const online = { roomId: "zoom", roomName: "Zoom", roomOnline: true }
    const clashes = findClashes(
      slot({ id: "s2", batchId: "b2", trainerIds: ["t2"], ...online }),
      [slot(online)],
    )
    expect(clashes).toEqual([])
  })
})

describe("timesInOrder", () => {
  it("needs the end after the start on the same day", () => {
    expect(timesInOrder("09:00", "11:00")).toBe(true)
    expect(timesInOrder("09:00", "09:00")).toBe(false)
    expect(timesInOrder("18:00", "09:00")).toBe(false)
  })
})

describe("sessionDates", () => {
  it("lists the weekday's dates in the range, skipping holidays", () => {
    expect(
      sessionDates({
        from: "2026-11-23",
        until: "2026-12-07",
        day: "Mon",
        holidays: new Set(["2026-11-30"]),
      }),
    ).toEqual(["2026-11-23", "2026-12-07"])
  })

  it("starts at the first matching day and is empty for an empty range", () => {
    expect(
      sessionDates({
        from: "2026-11-24",
        until: "2026-12-07",
        day: "Mon",
        holidays: new Set(),
      }),
    ).toEqual(["2026-11-30", "2026-12-07"])
    expect(
      sessionDates({
        from: "2026-12-08",
        until: "2026-12-07",
        day: "Mon",
        holidays: new Set(),
      }),
    ).toEqual([])
  })

  it("knows the weekday of a date", () => {
    expect(weekdayFor("2026-11-23")).toBe("Mon")
    expect(weekdayFor("2026-11-29")).toBe("Sun")
  })
})

describe("attendanceRate", () => {
  it("counts present and late as attended and leaves excused and unmarked out", () => {
    expect(attendanceRate(["Present", "Late", "Absent", "Excused", null])).toBe(
      67,
    )
    expect(
      attendanceRate(["Present", "Present", "Late", "Absent", "Excused"]),
    ).toBe(75)
  })

  it("is null when nothing counts", () => {
    expect(attendanceRate(["Excused", null])).toBeNull()
    expect(attendanceRate([])).toBeNull()
  })
})
