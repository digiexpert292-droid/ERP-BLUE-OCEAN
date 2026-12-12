import "server-only"
import { modules, roles } from "@/lib/rbac"
import { campusClock } from "@/lib/time"
import type { Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { requirePermission } from "@/server/guards/guards"

// Settings › Audit log & logins: the saved audit trail and recent sign-ins
// (one row per signed-in browser). Permission row: "settings".

const LIMIT = 500

export type AuditRow = {
  id: string
  time: string
  user: string
  action: string
  module: string
  record: string
  detail: string
}

export type LoginRow = {
  id: string
  time: string
  user: string
  role: string
  device: string
  ip: string
}

const at = (d: Date) => {
  const c = campusClock(d)
  return `${c.date} ${c.time}`
}
const actionLabel: Record<string, string> = {
  create: "Created",
  update: "Updated",
  delete: "Deleted",
  approve: "Approved",
}
const moduleLabel = (key: string) =>
  modules.find((m) => m.key === key)?.label ?? key
const roleLabel = (key: string) =>
  roles.find((r) => r.key === key)?.label ?? key

/** The sign-in address; "This computer" for a local (development) sign-in. */
export function ipLabel(ip: string | null): string {
  if (!ip) return "—"
  const local =
    ip === "::1" ||
    ip.startsWith("127.") ||
    /^[0:]+1?$/.test(ip) ||
    ip === "::ffff:127.0.0.1"
  return local ? "This computer" : ip
}

/** A short device name from the browser's user agent. */
export function deviceOf(agent: string | null): string {
  if (!agent) return "Unknown"
  const os = /Windows/.test(agent)
    ? "Windows"
    : /Android/.test(agent)
      ? "Android"
      : /iPhone|iPad/.test(agent)
        ? "iOS"
        : /Mac OS/.test(agent)
          ? "macOS"
          : /Linux/.test(agent)
            ? "Linux"
            : "Other"
  const browser = /Edg\//.test(agent)
    ? "Edge"
    : /Chrome\//.test(agent)
      ? "Chrome"
      : /Firefox\//.test(agent)
        ? "Firefox"
        : /Safari\//.test(agent)
          ? "Safari"
          : "Browser"
  return `${browser} on ${os}`
}

export async function listAuditLog(ctx: Context): Promise<AuditRow[]> {
  await requirePermission(ctx, "settings", "view")
  const rows = await ctx.db.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: LIMIT,
    select: {
      id: true,
      createdAt: true,
      action: true,
      module: true,
      recordType: true,
      summary: true,
      user: { select: { name: true } },
    },
  })
  return rows.map((r) => ({
    id: r.id,
    time: at(r.createdAt),
    user: r.user?.name ?? "System",
    action: actionLabel[r.action] ?? r.action,
    module: moduleLabel(r.module),
    record: r.recordType.replaceAll("_", " "),
    detail: r.summary,
  }))
}

export async function listLogins(ctx: Context): Promise<LoginRow[]> {
  await requirePermission(ctx, "settings", "view")
  const members = await ctx.db.user.findMany({
    where: { authUserId: { not: null } },
    select: { authUserId: true, name: true, role: { select: { key: true } } },
  })
  const byAccount = new Map(members.map((m) => [m.authUserId!, m]))
  if (!byAccount.size) return []
  // Sign-in sessions belong to accounts, not institutes, so they are read
  // directly and limited to this institute's members.
  const sessions = await prisma.authSession.findMany({
    where: { userId: { in: [...byAccount.keys()] } },
    orderBy: { createdAt: "desc" },
    take: LIMIT,
    select: {
      id: true,
      userId: true,
      createdAt: true,
      userAgent: true,
      ipAddress: true,
    },
  })
  return sessions.map((s) => {
    const m = byAccount.get(s.userId)!
    return {
      id: s.id,
      time: at(s.createdAt),
      user: m.name,
      role: roleLabel(m.role.key),
      device: deviceOf(s.userAgent),
      ip: ipLabel(s.ipAddress),
    }
  })
}
