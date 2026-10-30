"use client"

import { useState } from "react"
import Link from "next/link"
import {
  BookOpen,
  Briefcase,
  Calculator,
  Crown,
  GraduationCap,
  HeartHandshake,
  Presentation,
  RotateCcw,
  Save,
  ShieldCheck,
  UserCog,
  type LucideIcon,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { PageHeader } from "@/components/shared/page-header"
import {
  AccessBadge,
  AccessLevelSelect,
  TrainerSwitchList,
} from "@/components/access/access-level"
import { users } from "@/lib/mock/users"
import {
  defaultMatrix,
  defaultTrainerSwitches,
  modules,
  portalForRole,
  roles,
  type AccessLevel,
  type RoleKey,
} from "@/lib/rbac"

const roleIcons: Record<RoleKey, LucideIcon> = {
  super_admin: Crown,
  admin: ShieldCheck,
  coordinator: BookOpen,
  accounts: Calculator,
  front_desk: UserCog,
  hr: Briefcase,
  trainer: Presentation,
  student: GraduationCap,
  parent: HeartHandshake,
}

export function RolesManager() {
  const [matrix, setMatrix] = useState(defaultMatrix)
  const [switches, setSwitches] = useState(defaultTrainerSwitches)
  const [dirty, setDirty] = useState(false)

  function setCell(
    role: RoleKey,
    module: (typeof modules)[number]["key"],
    level: AccessLevel,
  ) {
    setMatrix((m) => ({ ...m, [role]: { ...m[role], [module]: level } }))
    setDirty(true)
  }

  function reset() {
    setMatrix(defaultMatrix())
    setSwitches(defaultTrainerSwitches())
    setDirty(false)
    toast.info("Restored the default permissions from the system plan.")
  }

  function save() {
    setDirty(false)
    toast.success("Permissions saved", {
      description:
        "Changes apply on each user's next request. (Demo — not stored yet.)",
    })
  }

  return (
    <>
      <PageHeader
        title="Roles & permissions"
        description="Each role gives a ready-made set of permissions. Adjust single people under User access."
        actions={
          <>
            <Button variant="outline" onClick={reset}>
              <RotateCcw /> Reset to defaults
            </Button>
            <Button onClick={save} disabled={!dirty}>
              <Save /> Save changes
            </Button>
          </>
        }
      />

      <Tabs defaultValue="roles">
        <TabsList className="mb-4">
          <TabsTrigger value="roles">Roles</TabsTrigger>
          <TabsTrigger value="matrix">Permission matrix</TabsTrigger>
          <TabsTrigger value="trainer">Trainer defaults</TabsTrigger>
        </TabsList>

        <TabsContent value="roles">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {roles.map((role) => {
              const Icon = roleIcons[role.key]
              const count = users.filter((u) => u.role === role.key).length
              const fullCount = modules.filter(
                (m) => matrix[role.key][m.key] === "full",
              ).length
              const anyCount = modules.filter(
                (m) => matrix[role.key][m.key] !== "none",
              ).length
              return (
                <Card key={role.key} className="gap-0 p-5">
                  <div className="flex items-start gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-wave-100 text-navy-700 dark:bg-wave-400/15 dark:text-wave-400">
                      <Icon className="size-5" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="font-semibold">{role.label}</h3>
                      <p className="text-xs text-muted-foreground">
                        {role.person} · {portalForRole(role.key)} portal
                      </p>
                    </div>
                    <span className="ml-auto rounded-full bg-muted px-2 py-0.5 text-xs font-medium tabular-nums">
                      {count} {count === 1 ? "user" : "users"}
                    </span>
                  </div>
                  <p className="mt-3 text-sm text-muted-foreground">
                    {role.description}
                  </p>
                  <div className="mt-4 flex items-center gap-3 border-t pt-3 text-xs text-muted-foreground">
                    <span>
                      <span className="font-semibold text-foreground">
                        {anyCount}
                      </span>{" "}
                      of {modules.length} modules
                    </span>
                    <span>·</span>
                    <span>
                      <span className="font-semibold text-foreground">
                        {fullCount}
                      </span>{" "}
                      full
                    </span>
                  </div>
                </Card>
              )
            })}
          </div>
        </TabsContent>

        <TabsContent value="matrix">
          <Card className="gap-0 overflow-hidden p-0">
            <div className="flex flex-wrap items-center gap-3 border-b px-4 py-3 text-xs text-muted-foreground">
              <span>Legend:</span>
              <AccessBadge level="full" /> everything
              <AccessBadge level="view" /> read only
              <AccessBadge level="own" /> only their own batches/records
              <AccessBadge level="none" /> no access
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1100px] text-sm">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="sticky left-0 z-10 bg-muted px-4 py-3 text-left text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                      Module
                    </th>
                    {roles.map((r) => (
                      <th
                        key={r.key}
                        className="px-2 py-3 text-left text-xs font-semibold tracking-wide whitespace-nowrap text-muted-foreground uppercase"
                      >
                        {r.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {modules.map((m) => (
                    <tr key={m.key} className="hover:bg-muted/30">
                      <td className="sticky left-0 z-10 bg-card px-4 py-2 font-medium whitespace-nowrap">
                        {m.label}
                      </td>
                      {roles.map((r) => (
                        <td key={r.key} className="px-2 py-2">
                          <AccessLevelSelect
                            label={`${r.label} – ${m.label}`}
                            locked={r.key === "super_admin"}
                            value={matrix[r.key][m.key]}
                            onChange={(v) =>
                              v !== "default" && setCell(r.key, m.key, v)
                            }
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="trainer">
          <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
            <TrainerSwitchList
              values={switches}
              onChange={(key, value) => {
                setSwitches((s) => ({ ...s, [key]: value }))
                setDirty(true)
              }}
            />
            <Card className="h-fit gap-2 p-5 text-sm">
              <h3 className="font-semibold">How trainer access works</h3>
              <p className="text-muted-foreground">
                These are the switches a new trainer starts with. Change one
                trainer under{" "}
                <Link
                  href="/admin/roles/users"
                  className="font-medium text-ocean-500 underline dark:text-wave-400"
                >
                  User access
                </Link>
                .
              </p>
              <p className="text-muted-foreground">
                Every switch only applies to the batches assigned to that
                trainer. A trainer never sees another trainer&apos;s batches
                unless added as a co-trainer.
              </p>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </>
  )
}
