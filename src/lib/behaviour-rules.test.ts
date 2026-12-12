import { describe, expect, it } from "vitest"
import {
  behaviourCategories,
  canSeeNote,
  entryError,
  houseTotals,
  studentPoints,
  type BehaviourEntry,
  type CounsellingNote,
} from "@/lib/behaviour-rules"

const entry = (
  id: string,
  studentId: string,
  points: number,
): BehaviourEntry => ({
  id,
  studentId,
  date: "2026-10-20",
  kind: points > 0 ? "Merit" : "Incident",
  category: points > 0 ? "Helpfulness" : "Late to class",
  points,
  note: "Noted",
  parentNotified: false,
  recordedBy: "U-002",
})

describe("behaviourCategories", () => {
  it("gives merits positive and incidents negative default points", () => {
    expect(behaviourCategories.length).toBeGreaterThan(5)
    for (const c of behaviourCategories)
      expect(c.kind === "Merit" ? c.points > 0 : c.points < 0).toBe(true)
  })
})

describe("entryError", () => {
  const ok = {
    kind: "Merit" as const,
    points: 5,
    category: "Helpfulness",
    note: "Helped a classmate",
  }
  it("accepts a well-formed entry", () => {
    expect(entryError(ok)).toBeNull()
    expect(
      entryError({
        ...ok,
        kind: "Incident",
        points: -2,
        category: "Late to class",
      }),
    ).toBeNull()
  })
  it("refuses wrong-signed points, a missing category or note", () => {
    expect(entryError({ ...ok, points: -5 })).toMatch(/merit/i)
    expect(entryError({ ...ok, kind: "Incident", points: 3 })).toMatch(
      /incident/i,
    )
    expect(entryError({ ...ok, points: 0 })).toMatch(/merit/i)
    expect(entryError({ ...ok, points: 2.5 })).toMatch(/whole/i)
    expect(entryError({ ...ok, category: "" })).toMatch(/category/i)
    expect(entryError({ ...ok, note: "  " })).toMatch(/note/i)
  })
})

describe("studentPoints", () => {
  it("adds merits and incidents for one student", () => {
    const list = [
      entry("1", "A", 5),
      entry("2", "A", -2),
      entry("3", "A", 3),
      entry("4", "B", 10),
    ]
    expect(studentPoints(list, "A")).toEqual({
      merits: 8,
      incidents: -2,
      net: 6,
    })
    expect(studentPoints(list, "C")).toEqual({
      merits: 0,
      incidents: 0,
      net: 0,
    })
  })
})

describe("houseTotals", () => {
  it("sums members' points per house, highest first, empty houses at 0", () => {
    const houses = [
      { id: "H1", name: "Indus" },
      { id: "H2", name: "Ravi" },
      { id: "H3", name: "Chenab" },
    ]
    const of: Record<string, string> = { A: "H1", B: "H2" }
    const list = [
      entry("1", "A", 5),
      entry("2", "B", 10),
      entry("3", "A", -2),
      entry("4", "Z", 50),
    ]
    expect(houseTotals(houses, (id) => of[id], list)).toEqual([
      { id: "H2", name: "Ravi", points: 10 },
      { id: "H1", name: "Indus", points: 3 },
      { id: "H3", name: "Chenab", points: 0 },
    ])
  })
})

describe("canSeeNote", () => {
  const note: CounsellingNote = {
    id: "N1",
    studentId: "A",
    date: "2026-10-20",
    counsellorId: "U-005",
    summary: "Exam stress",
    private: true,
  }
  it("shows a note only to its author and the super admin", () => {
    expect(canSeeNote(note, { userId: "U-005", role: "coordinator" })).toBe(
      true,
    )
    expect(canSeeNote(note, { userId: "U-001", role: "super_admin" })).toBe(
      true,
    )
    expect(canSeeNote(note, { userId: "U-002", role: "admin" })).toBe(false)
    expect(canSeeNote(note, { userId: "U-014", role: "parent" })).toBe(false)
  })
})
