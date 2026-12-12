// Pure behaviour rules: entries, points, house totals and counselling privacy.
// Safe to import in client components (no sample data).

export type BehaviourKind = "Merit" | "Incident"

/** Categories with their default points; staff can change the points per entry. */
export const behaviourCategories: {
  name: string
  kind: BehaviourKind
  points: number
}[] = [
  { name: "Helpfulness", kind: "Merit", points: 5 },
  { name: "Excellent work", kind: "Merit", points: 5 },
  { name: "Leadership", kind: "Merit", points: 8 },
  { name: "Full attendance", kind: "Merit", points: 3 },
  { name: "Community service", kind: "Merit", points: 10 },
  { name: "Late to class", kind: "Incident", points: -2 },
  { name: "Homework not done", kind: "Incident", points: -3 },
  { name: "Disrupting class", kind: "Incident", points: -5 },
  { name: "Uniform / dress code", kind: "Incident", points: -2 },
  { name: "Bullying", kind: "Incident", points: -10 },
]

export type BehaviourEntry = {
  id: string
  studentId: string
  date: string
  kind: BehaviourKind
  category: string
  points: number
  note: string
  action?: string
  parentNotified: boolean
  recordedBy: string
}

/** Why an entry can't be saved, or null when it can. */
export function entryError(
  e: Pick<BehaviourEntry, "kind" | "points" | "category" | "note">,
): string | null {
  if (!e.category.trim()) return "Choose a category."
  if (!Number.isInteger(e.points)) return "Points must be a whole number."
  if (e.kind === "Merit" && e.points <= 0)
    return "A merit needs positive points."
  if (e.kind === "Incident" && e.points >= 0)
    return "An incident needs negative points."
  if (!e.note.trim()) return "Add a short note on what happened."
  return null
}

export function studentPoints(entries: BehaviourEntry[], studentId: string) {
  const own = entries.filter((e) => e.studentId === studentId)
  const merits = own
    .filter((e) => e.points > 0)
    .reduce((n, e) => n + e.points, 0)
  const incidents = own
    .filter((e) => e.points < 0)
    .reduce((n, e) => n + e.points, 0)
  return { merits, incidents, net: merits + incidents }
}

/** Each house's points (its members' entries), highest first. */
export function houseTotals(
  houses: { id: string; name: string }[],
  memberHouse: (studentId: string) => string | undefined,
  entries: BehaviourEntry[],
): { id: string; name: string; points: number }[] {
  const totals = new Map(houses.map((h) => [h.id, 0]))
  for (const e of entries) {
    const house = memberHouse(e.studentId)
    if (house && totals.has(house))
      totals.set(house, totals.get(house)! + e.points)
  }
  return houses
    .map((h) => ({ id: h.id, name: h.name, points: totals.get(h.id)! }))
    .sort((a, b) => b.points - a.points)
}

export type CounsellingNote = {
  id: string
  studentId: string
  date: string
  counsellorId: string
  summary: string
  private: true
}

/** Counselling notes are private: only the counsellor who wrote one and the super admin can read it. */
export function canSeeNote(
  note: CounsellingNote,
  viewer: { userId: string; role: string },
): boolean {
  return viewer.userId === note.counsellorId || viewer.role === "super_admin"
}
