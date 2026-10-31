import { describe, expect, it } from "vitest"
import { enabledModules, plans } from "@/lib/modules"
import { filterNav } from "@/lib/nav-filter"
import { navigation, type NavGroup } from "@/lib/navigation"

const hrefs = (groups: NavGroup[]) =>
  groups.flatMap((g) =>
    g.items.flatMap((i) => [i.href, ...(i.items ?? []).map((c) => c.href)]),
  )

describe("filterNav", () => {
  const learningOnly = enabledModules(["lms", "assessments"])

  it("removes finance links when fees are not bought", () => {
    const out = hrefs(filterNav(navigation.admin, learningOnly))
    expect(out.some((h) => h.startsWith("/admin/finance"))).toBe(false)
  })

  it("keeps core screens", () => {
    expect(hrefs(filterNav(navigation.admin, learningOnly))).toContain(
      "/admin/students",
    )
  })

  it("drops a parent item whose children are all removed", () => {
    const out = filterNav(navigation.admin, learningOnly)
    const titles = out.flatMap((g) => g.items.map((i) => i.title))
    expect(titles).not.toContain("Finance")
    expect(titles).not.toContain("Exams")
  })

  it("drops a group left without items", () => {
    const groups: NavGroup[] = [
      {
        label: "Money",
        items: navigation.admin
          .flatMap((g) => g.items)
          .filter((i) => i.href === "/admin/finance"),
      },
    ]
    expect(filterNav(groups, learningOnly)).toEqual([])
  })

  it("changes nothing for an institute with every module", () => {
    const all = enabledModules(
      plans.find((p) => p.id === "enterprise")!.modules,
    )
    expect(filterNav(navigation.admin, all)).toEqual(navigation.admin)
  })
})
