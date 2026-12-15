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

  it("hides the Accounting menu from Growth institutes", () => {
    const growth = enabledModules(plans.find((p) => p.id === "growth")!.modules)
    const out = filterNav(navigation.admin, growth)
    expect(hrefs(out).some((h) => h.startsWith("/admin/accounting"))).toBe(
      false,
    )
    const pro = enabledModules(plans.find((p) => p.id === "pro")!.modules)
    expect(hrefs(filterNav(navigation.admin, pro))).toContain(
      "/admin/accounting/vouchers",
    )
  })

  it("shows the HR depth screens to Pro but not Growth", () => {
    const growth = enabledModules(plans.find((p) => p.id === "growth")!.modules)
    const pro = enabledModules(plans.find((p) => p.id === "pro")!.modules)
    const screens = [
      "/admin/hr",
      "/admin/hr/recruitment",
      "/admin/hr/onboarding",
      "/admin/hr/appraisals",
      "/admin/hr/documents",
    ]
    const g = hrefs(filterNav(navigation.admin, growth))
    const p = hrefs(filterNav(navigation.admin, pro))
    for (const x of screens) {
      expect(g).not.toContain(x)
      expect(p).toContain(x)
    }
  })

  it("shows the AI links to Enterprise but not Growth", () => {
    const growth = enabledModules(plans.find((p) => p.id === "growth")!.modules)
    const all = enabledModules(
      plans.find((p) => p.id === "enterprise")!.modules,
    )
    for (const x of ["/admin/settings/ai", "/admin/at-risk"]) {
      expect(hrefs(filterNav(navigation.admin, growth))).not.toContain(x)
      expect(hrefs(filterNav(navigation.admin, all))).toContain(x)
    }
  })

  it("changes nothing for a school with every module", () => {
    const all = enabledModules(
      plans.find((p) => p.id === "enterprise")!.modules,
    )
    expect(filterNav(navigation.admin, all, "school")).toEqual(navigation.admin)
  })
})

describe("filterNav by institute type", () => {
  const groups: NavGroup[] = [
    {
      label: "School",
      items: [
        {
          title: "Sections",
          href: "/admin/academics/sections",
          icon: navigation.admin[0]!.items[0]!.icon,
          types: ["school"],
        },
      ],
    },
  ]
  const all = enabledModules(plans.find((p) => p.id === "enterprise")!.modules)

  it("hides school-only items from other institutes", () => {
    expect(filterNav(groups, all, "academy")).toEqual([])
  })

  it("keeps them for schools", () => {
    expect(hrefs(filterNav(groups, all, "school"))).toEqual([
      "/admin/academics/sections",
    ])
  })

  it("hides screens the person has no access to", () => {
    const all = enabledModules(plans.at(-1)!.modules)
    const out = hrefs(
      filterNav(navigation.admin, all, undefined, new Set(["fees", "users"])),
    )
    expect(out).not.toContain("/admin/finance/challans")
    expect(out).not.toContain("/admin/roles")
    // Expenses and payroll follow their own row, not fees.
    expect(out).toContain("/admin/finance/expenses")
    expect(out).toContain("/admin/students")
    expect(out).toContain("/admin")
  })
})
