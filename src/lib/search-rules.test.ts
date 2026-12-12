import { describe, expect, it } from "vitest"
import type { ModuleId } from "@/lib/modules"
import {
  inboxTotals,
  normalise,
  scoreMatch,
  searchIndex,
  type InboxGroup,
  type SearchItem,
} from "./search-rules"

const item = (p: Partial<SearchItem>): SearchItem => ({
  kind: "Students",
  id: "X",
  title: "",
  detail: "",
  href: "/",
  ...p,
})

const all = new Set<ModuleId>(["core", "accounting", "hr"])

describe("normalise", () => {
  it("drops case and accents", () => {
    expect(normalise("Café ÄYESHA")).toBe("cafe ayesha")
  })
})

describe("scoreMatch", () => {
  it("ranks exact id, then title start, then word start, then contains", () => {
    const s = item({ id: "BO-2427", title: "Ali Raza" })
    expect(scoreMatch("bo-2427", s)).toBe(100)
    expect(scoreMatch("ali", s)).toBe(50)
    expect(scoreMatch("raz", s)).toBe(30)
    expect(scoreMatch("li r", s)).toBe(10)
    expect(scoreMatch("zzz", s)).toBe(0)
  })

  it("finds accented titles without accents", () => {
    expect(scoreMatch("cafe", item({ title: "Café Ledger" }))).toBe(50)
  })
})

describe("searchIndex", () => {
  const items: SearchItem[] = [
    item({
      kind: "Pages",
      id: "p1",
      title: "Students",
      href: "/admin/students",
    }),
    item({
      kind: "Pages",
      id: "p2",
      title: "Vouchers",
      href: "/admin/accounting/vouchers",
      module: "accounting",
    }),
    item({ id: "S1", title: "Ayesha Khan" }),
    item({ id: "S2", title: "Sana Ayesha" }),
    ...Array.from({ length: 8 }, (_, i) =>
      item({ kind: "Staff", id: `T${i}`, title: `Ayesha ${i}` }),
    ),
  ]

  it("returns nothing for blank or 1-character queries", () => {
    expect(searchIndex(items, "", all)).toEqual([])
    expect(searchIndex(items, " a ", all)).toEqual([])
  })

  it("puts a title that starts with the query first", () => {
    const students = searchIndex(items, "ayesha", all).find(
      (g) => g.kind === "Students",
    )!
    expect(students.items.map((i) => i.id)).toEqual(["S1", "S2"])
  })

  it("keeps the group order and caps each group at 5", () => {
    const groups = searchIndex(
      [...items, item({ kind: "Pages", id: "p3", title: "Ayesha page" })],
      "ayesha",
      all,
    )
    expect(groups.map((g) => g.kind)).toEqual(["Pages", "Students", "Staff"])
    expect(groups.find((g) => g.kind === "Staff")!.items).toHaveLength(5)
  })

  it("drops items whose module is off", () => {
    const growth = new Set<ModuleId>(["core"])
    expect(searchIndex(items, "vouchers", growth)).toEqual([])
    expect(searchIndex(items, "vouchers", all)[0].items[0].id).toBe("p2")
  })
})

describe("inboxTotals", () => {
  const groups: InboxGroup[] = [
    {
      area: "Academic",
      module: "core",
      items: [
        { label: "Results", count: 2, href: "/a" },
        { label: "Quizzes", count: 0, href: "/b" },
      ],
    },
    {
      area: "HR",
      module: "hr",
      items: [{ label: "Leave", count: 3, href: "/c" }],
    },
  ]

  it("hides switched-off modules and zero items, and totals what is shown", () => {
    const r = inboxTotals(groups, new Set<ModuleId>(["core"]))
    expect(r.total).toBe(2)
    expect(r.groups).toHaveLength(1)
    expect(r.groups[0].items.map((i) => i.label)).toEqual(["Results"])
  })

  it("drops an item whose own module is off", () => {
    const r = inboxTotals(
      [
        {
          area: "Finance",
          module: "core",
          items: [
            { label: "Refunds", count: 1, href: "/r" },
            { label: "Payroll", count: 4, href: "/p", module: "payroll" },
          ],
        },
      ],
      new Set<ModuleId>(["core"]),
    )
    expect(r.total).toBe(1)
  })

  it("adds every shown group", () => {
    expect(inboxTotals(groups, all).total).toBe(5)
  })
})
