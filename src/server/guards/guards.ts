import "server-only"
import { forbidden, redirect } from "next/navigation"
import type { ModuleId } from "@/lib/modules"
import {
  levelAllows,
  modules,
  type AccessLevel,
  type ModuleKey,
} from "@/lib/rbac"
import { inAction } from "@/server/actions/action-scope"
import type { Context, Viewer } from "@/server/context/context"

// Checks every server action runs before it touches data. Each failure is an
// AccessError whose code maps to one fixed message for the person.

export type AccessCode =
  "SIGN_IN" | "NOT_MEMBER" | "MODULE_LOCKED" | "FORBIDDEN"

export const ACCESS_MESSAGES: Record<AccessCode, string> = {
  SIGN_IN: "Please sign in.",
  NOT_MEMBER: "You don't have access to this institute.",
  MODULE_LOCKED: "This feature isn't in your plan.",
  FORBIDDEN: "You don't have permission to do this.",
}

export class AccessError extends Error {
  constructor(readonly code: AccessCode) {
    super(ACCESS_MESSAGES[code])
    this.name = "AccessError"
  }
}

/** The signed-in member, or an AccessError (signed out / not a member). */
export function requireViewer(ctx: Context): Viewer {
  if (!ctx.authUserId) {
    // The proxy only sees that a session cookie exists; an expired or
    // signed-out session reaches here. A page sends the person to sign in
    // instead of showing the error page; an action returns the message.
    if (!inAction()) redirect("/login?reason=expired")
    throw new AccessError("SIGN_IN")
  }
  if (!ctx.viewer) throw new AccessError("NOT_MEMBER")
  return ctx.viewer
}

export function requireModule(ctx: Context, id: ModuleId): void {
  if (!ctx.modules.has(id)) throw new AccessError("MODULE_LOCKED")
}

/**
 * The viewer's level for a permission row: their personal override if one is
 * set, otherwise their role's level. A missing row means no access.
 */
async function levelFor(ctx: Context, viewer: Viewer, module: ModuleKey) {
  const permission = { key: module }
  const [override, fromRole] = await Promise.all([
    ctx.db.userPermission.findFirst({
      where: { userId: viewer.membershipId, permission },
      select: { level: true },
    }),
    ctx.db.rolePermission.findFirst({
      where: { roleId: viewer.roleId, permission },
      select: { level: true },
    }),
  ])
  const level = override?.level ?? fromRole?.level ?? "NONE"
  return level.toLowerCase() as AccessLevel
}

/** Permission rows the viewer has no access to at all (for hiding menus). */
export async function blockedModules(ctx: Context): Promise<ModuleKey[]> {
  const viewer = ctx.viewer
  if (!viewer) return modules.map((m) => m.key)
  const select = { level: true, permission: { select: { key: true } } }
  const [overrides, fromRole] = await Promise.all([
    ctx.db.userPermission.findMany({
      where: { userId: viewer.membershipId },
      select,
    }),
    ctx.db.rolePermission.findMany({
      where: { roleId: viewer.roleId },
      select,
    }),
  ])
  const levelOf = (rows: typeof fromRole, key: string) =>
    rows.find((r) => r.permission.key === key)?.level
  return modules
    .map((m) => m.key)
    .filter(
      (key) =>
        (levelOf(overrides, key) ?? levelOf(fromRole, key) ?? "NONE") ===
        "NONE",
    )
}

/** The viewer's access level for a permission row ("none" when signed out). */
export async function accessLevel(
  ctx: Context,
  module: ModuleKey,
): Promise<AccessLevel> {
  return ctx.viewer ? levelFor(ctx, ctx.viewer, module) : "none"
}

/** Whether the viewer may do this; for showing or hiding a control. */
export async function canDo(
  ctx: Context,
  module: ModuleKey,
  needed: "view" | "full",
): Promise<boolean> {
  if (!ctx.viewer) return false
  return levelAllows(await levelFor(ctx, ctx.viewer, module), needed)
}

/** Super admin or admin, including a custom role based on admin. */
export function isAdmin(ctx: Context): boolean {
  return ctx.viewer?.role === "super_admin" || ctx.viewer?.role === "admin"
}

/**
 * Whether the viewer may hand out or take away access: roles, permissions,
 * trainer switches and login invites. Only a super admin or admin may, even
 * when someone else was given full access to "Users & roles".
 */
export async function canManageAccess(ctx: Context): Promise<boolean> {
  return isAdmin(ctx) && (await canDo(ctx, "users", "full"))
}

export async function requireAccessManager(ctx: Context): Promise<void> {
  if (!(await canManageAccess(ctx))) {
    requireViewer(ctx)
    throw new AccessError("FORBIDDEN")
  }
}

export async function requirePermission(
  ctx: Context,
  module: ModuleKey,
  needed: "view" | "full",
): Promise<void> {
  if (!(await canDo(ctx, module, needed))) {
    requireViewer(ctx)
    // A page shows the 403 page; an action returns the message to its form.
    if (!inAction()) forbidden()
    throw new AccessError("FORBIDDEN")
  }
}
