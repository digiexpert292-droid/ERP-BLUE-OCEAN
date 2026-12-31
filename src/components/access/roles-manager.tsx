"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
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
  UserPlus,
  type LucideIcon,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { PageHeader } from "@/components/shared/page-header"
import { RecordsView } from "@/components/shared/records-view"
import { ViewToggle, type RecordView } from "@/components/shared/view-toggle"
import {
  AccessBadge,
  AccessLevelSelect,
} from "@/components/access/access-level"
import { AddRoleButton, RoleActions } from "@/components/access/role-forms"
import {
  modules,
  roles as builtInRoles,
  type AccessLevel,
  type ModuleKey,
  type RoleKey,
} from "@/lib/rbac"
import { saveRoleMatrix } from "@/server/modules/access/actions"
import type { RoleCard, RolesView } from "@/server/modules/access/roles"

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

type Edits = Record<string, Partial<Record<ModuleKey, AccessLevel>>>

/** Roles (built-in and the institute's own) and their access per module. */
export function RolesManager({
  initial,
  canEdit,
}: {
  initial: RolesView
  canEdit: boolean
}) {
  const router = useRouter()
  const roles = initial.roles
  // Unsaved cells only; the rest shows what is saved, so a refresh after
  // adding or deleting a role keeps the matrix in step.
  const [layout, setLayout] = useState<RecordView>("grid")
  const [edits, setEdits] = useState<Edits>({})
  const [saving, startSaving] = useTransition()
  const levelOf = (r: RoleCard, m: ModuleKey) =>
    edits[r.key]?.[m] ?? r.levels[m]
  const changes = roles.flatMap((r) =>
    modules
      .filter((m) => levelOf(r, m.key) !== r.levels[m.key])
      .map((m) => ({ role: r.key, module: m.key, level: levelOf(r, m.key) })),
  )

  function setCell(role: string, module: ModuleKey, level: AccessLevel) {
    setEdits((e) => ({ ...e, [role]: { ...e[role], [module]: level } }))
  }

  const save = () =>
    startSaving(async () => {
      const result = await saveRoleMatrix({ changes })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      setEdits({})
      router.refresh()
      toast.success("Permissions saved", {
        description: "They apply on each person's next page load.",
      })
    })

  return (
    <>
      <PageHeader
        title="Roles & permissions"
        description="Each role gives a ready-made set of permissions. Add your own roles, and adjust single people under User access."
        actions={
          canEdit && (
            <>
              <AddRoleButton allRoles={roles} />
              <Button
                variant="outline"
                onClick={() => setEdits({})}
                disabled={!changes.length || saving}
              >
                <RotateCcw /> Undo changes
              </Button>
              <Button onClick={save} disabled={!changes.length || saving}>
                <Save /> {saving ? "Saving…" : "Save changes"}
              </Button>
            </>
          )
        }
      />

      <Tabs defaultValue="roles">
        <TabsList className="mb-4">
          <TabsTrigger value="roles">Roles</TabsTrigger>
          <TabsTrigger value="matrix">Permission matrix</TabsTrigger>
        </TabsList>

        <TabsContent value="roles">
          <div className="mb-3 flex justify-end">
            <ViewToggle view={layout} onChange={setLayout} />
          </div>
          {layout === "list" ? (
            <RecordsView
              view="list"
              items={roles}
              rowKey={(r) => r.key}
              titleLabel="Role"
              title={(r) => r.label}
              fields={[
                {
                  label: "Who",
                  cell: (r) =>
                    r.custom
                      ? `Custom · from ${r.baseLabel}`
                      : (builtInRoles.find((b) => b.key === r.key)?.person ??
                        "—"),
                },
                { label: "Portal", cell: (r) => r.portal },
                { label: "Users", numeric: true, cell: (r) => r.users },
                {
                  label: "Modules",
                  numeric: true,
                  cell: (r) =>
                    `${modules.filter((m) => levelOf(r, m.key) !== "none").length} of ${modules.length}`,
                },
                {
                  label: "Full",
                  numeric: true,
                  cell: (r) =>
                    modules.filter((m) => levelOf(r, m.key) === "full").length,
                },
              ]}
              actions={
                canEdit
                  ? (r) => (r.custom ? <RoleActions role={r} /> : null)
                  : undefined
              }
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {roles.map((role) => {
                const Icon = role.custom
                  ? UserPlus
                  : roleIcons[role.key as RoleKey]
                const count = role.users
                const person = builtInRoles.find(
                  (r) => r.key === role.key,
                )?.person
                const fullCount = modules.filter(
                  (m) => levelOf(role, m.key) === "full",
                ).length
                const anyCount = modules.filter(
                  (m) => levelOf(role, m.key) !== "none",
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
                          {role.custom
                            ? `Custom · started from ${role.baseLabel}`
                            : person}{" "}
                          · {role.portal} portal
                        </p>
                      </div>
                      <span className="ml-auto rounded-full bg-muted px-2 py-0.5 text-xs font-medium tabular-nums">
                        {count} {count === 1 ? "user" : "users"}
                      </span>
                    </div>
                    <p className="mt-3 text-sm text-muted-foreground">
                      {role.description || "No description yet."}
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
                    {role.custom && canEdit && (
                      <div className="mt-3">
                        <RoleActions role={role} />
                      </div>
                    )}
                  </Card>
                )
              })}
            </div>
          )}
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
                            locked={!canEdit || r.key === "super_admin"}
                            value={levelOf(r, m.key)}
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
      </Tabs>
    </>
  )
}
