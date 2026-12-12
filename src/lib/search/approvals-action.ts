"use server"

import { enabledModules, moduleForPath } from "@/lib/modules"
import { tenants } from "@/lib/institutes"
import { portalForRole } from "@/lib/rbac"
import { inboxTotals, type InboxGroup } from "@/lib/search-rules"
import { getViewer } from "@/lib/viewer-server"
import { getContext } from "@/server/context/context"
import { deskLearning } from "@/server/modules/lms/stats"
import { deskExams } from "@/server/modules/exams/results"
import { deskHr } from "@/server/modules/hr/home"
import { financeApprovals } from "@/server/modules/insights/dashboard"

// Everything waiting on a decision, for the topbar inbox. Admin roles only;
// items from modules the institute hasn't bought are left out.

const areas = { academic: "Academic", finance: "Finance", hr: "HR" } as const

export async function pendingApprovals(): Promise<{
  groups: InboxGroup[]
  total: number
}> {
  const tenant = tenants[0]!
  const role = (await getViewer())?.role
  if (!role || portalForRole(role) !== "admin") return { groups: [], total: 0 }
  const ctx = await getContext()
  const learning = [...(await deskExams(ctx)), ...(await deskLearning(ctx))]
  const all = {
    academic: learning,
    finance: await financeApprovals(ctx),
    hr: await deskHr(ctx),
  }
  const groups = Object.entries(all).map(([key, items]): InboxGroup => ({
    area: areas[key as keyof typeof areas],
    module: "core",
    items: items.map((i) => ({
      ...i,
      module: moduleForPath(i.href) ?? undefined,
    })),
  }))
  return inboxTotals(groups, enabledModules(tenant.modules))
}
