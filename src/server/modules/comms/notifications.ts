import "server-only"
import { z } from "zod"
import { Prisma } from "@/generated/prisma/client"
import {
  CHANNELS,
  fillTemplate,
  notificationRuleCatalogue,
  ruleDefinition,
  type MyNotifications,
  type Channel,
  type NotificationRule,
  type NotificationType,
  type RuleKey,
} from "@/lib/comms-rules"
import { formatMoney } from "@/lib/format"
import { attendanceRate } from "@/lib/schedule-rules"
import {
  addDays,
  campusClock,
  campusInstant,
  formatDate,
  startOfWeek,
} from "@/lib/time"
import { ActionError, runAction } from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import { forTenant, type TenantDb } from "@/server/db/tenant-scope"
import { LOW_ATTENDANCE_LIMIT } from "@/server/modules/schedule/attendance-stats"
import { deliverAfterCommit, notifyUsers } from "./deliver"
import { runSelfAction } from "./self-action"

// The bell and notification pages, the automatic-notification rules, and
// the daily reminders job. Rule definitions live in code (comms-rules.ts);
// the database stores only each institute's on/off, channels and template.

const at = (d: Date) => {
  const c = campusClock(d)
  return `${c.date} ${c.time}`
}

// ---------- My notifications ----------

/** The viewer's own notifications, newest first, plus the unread count. */
export async function myNotifications(
  ctx: Context,
  { limit = 50 }: { limit?: number } = {},
): Promise<MyNotifications> {
  if (!ctx.viewer) return { items: [], unread: 0 }
  const userId = ctx.viewer.membershipId
  const [rows, unread] = await Promise.all([
    ctx.db.notification.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: limit,
    }),
    ctx.db.notification.count({ where: { userId, readAt: null } }),
  ])
  return {
    items: rows.map((n) => ({
      id: n.id,
      type: n.type as NotificationType,
      title: n.title,
      detail: n.detail ?? "",
      at: at(n.createdAt),
      unread: !n.readAt,
      href: n.link ?? undefined,
    })),
    unread,
  }
}

const markReadSchema = z.union([
  z.object({ ids: z.array(z.string().min(1)).min(1).max(500) }),
  z.object({ all: z.literal(true) }),
])

/** Marks the viewer's own notifications read (others' ids are ignored). */
export function markReadFor(ctx: Context, raw: unknown) {
  return runSelfAction(
    ctx,
    { input: markReadSchema },
    async ({ tx }, input) => {
      const { count } = await tx.notification.updateMany({
        where: {
          userId: ctx.viewer!.membershipId,
          readAt: null,
          ...("ids" in input ? { id: { in: input.ids } } : {}),
        },
        data: { readAt: new Date() },
      })
      return { count }
    },
    raw,
  )
}

// ---------- Rules ----------

type RuleState = {
  enabled: boolean
  channels: Channel[]
  templateId: string | null
}

const asChannels = (v: unknown): Channel[] =>
  Array.isArray(v) ? v.filter((c): c is Channel => CHANNELS.includes(c)) : []

async function ruleState(db: TenantDb, key: RuleKey): Promise<RuleState> {
  const def = ruleDefinition(key)!
  const saved = await db.notificationRule.findFirst({ where: { key } })
  return saved
    ? {
        enabled: saved.enabled,
        channels: asChannels(saved.channels),
        templateId: saved.templateId,
      }
    : { enabled: def.enabled, channels: def.channels, templateId: null }
}

/** The rule catalogue merged with the institute's saved choices. */
export async function notificationRules(
  ctx: Context,
): Promise<NotificationRule[]> {
  const saved = await ctx.db.notificationRule.findMany()
  const byKey = new Map(saved.map((r) => [r.key, r]))
  return notificationRuleCatalogue.map((def) => {
    const s = byKey.get(def.key)
    return {
      id: def.key,
      event: def.label,
      when: def.timing,
      audience: def.audience,
      channels: s ? asChannels(s.channels) : def.channels,
      enabled: s ? s.enabled : def.enabled,
      templateId: s?.templateId ?? null,
    }
  })
}

const ruleSchema = z.object({
  key: z.string().min(1),
  enabled: z.boolean(),
  channels: z.array(z.enum(["Portal", "Email", "WhatsApp", "SMS"])).max(4),
  templateId: z.string().nullable().optional(),
})

export function saveRuleFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: ruleSchema,
      module: "communication",
      permission: { module: "settings", level: "full" },
      audit: (input) => ({
        action: "update",
        module: "settings",
        recordType: "notification_rule",
        recordId: input.key,
        summary: `Automatic notification “${ruleDefinition(input.key)?.label}”: ${
          input.enabled ? "on" : "off"
        } (${input.channels.join(", ")})`,
      }),
    },
    async ({ tx }, input) => {
      const def = ruleDefinition(input.key)
      if (!def) throw new ActionError("This notification does not exist.")
      if (input.templateId) {
        const t = await tx.messageTemplate.findFirst({
          where: { id: input.templateId },
          select: { id: true },
        })
        if (!t) throw new ActionError("This template no longer exists.")
      }
      // Portal is always on.
      const channels = [...new Set<Channel>(["Portal", ...input.channels])]
      const data = {
        enabled: input.enabled,
        channels,
        templateId: input.templateId ?? null,
      }
      const saved = await tx.notificationRule.findFirst({
        where: { key: def.key },
        select: { key: true },
      })
      if (saved) {
        await tx.notificationRule.update({ where: { key: def.key }, data })
      } else {
        try {
          await tx.notificationRule.create({
            data: {
              ...data,
              tenantId: ctx.tenantId,
              key: def.key,
              label: def.label,
              timing: def.timing,
            },
          })
        } catch (e) {
          if (
            e instanceof Prisma.PrismaClientKnownRequestError &&
            e.code === "P2002"
          )
            throw new ActionError("Please try again.")
          throw e
        }
      }
      return { key: def.key }
    },
    raw,
  )
}

// ---------- Sending ----------

export type RuleSend = {
  userIds: string[]
  values: Record<string, string>
  link?: string
  /**
   * A (rule, item, day) key: a person who already has a notification with
   * this key is skipped, so a job run twice in a day sends once.
   */
  once?: string
}

async function sendRule(
  db: TenantDb,
  tenantId: string,
  key: RuleKey,
  send: RuleSend,
): Promise<number> {
  const def = ruleDefinition(key)!
  const state = await ruleState(db, key)
  if (!state.enabled) return 0
  let userIds = [...new Set(send.userIds)]
  const marker = send.once ? `#r=${send.once}` : ""
  if (marker && userIds.length) {
    const sent = await db.notification.findMany({
      where: { userId: { in: userIds }, link: { endsWith: marker } },
      select: { userId: true },
    })
    const done = new Set(sent.map((s) => s.userId))
    userIds = userIds.filter((id) => !done.has(id))
  }
  if (!userIds.length) return 0

  const template = state.templateId
    ? await db.messageTemplate.findFirst({ where: { id: state.templateId } })
    : null
  const title = fillTemplate(def.title, send.values)
  const detail = fillTemplate(def.detail, send.values)
  const email = template
    ? {
        subject: fillTemplate(template.subject ?? title, send.values),
        body: fillTemplate(template.body, send.values),
      }
    : undefined
  const ids = await db.$transaction((tx) =>
    notifyUsers(tx, {
      userIds,
      type: def.type,
      title,
      detail,
      link: `${send.link ?? ""}${marker}` || undefined,
      channels: [...new Set<Channel>(["Portal", ...state.channels])],
      email,
      source: `rule:${key}`.slice(0, 30),
    }),
  )
  await deliverAfterCommit(tenantId, ids)
  return userIds.length
}

/**
 * Sends an automatic notification after a save committed. Does nothing when
 * the rule is off. Never throws: a failed notification must not undo a save.
 */
export async function notifyRule(
  ctx: Context,
  key: RuleKey,
  send: RuleSend,
): Promise<number> {
  try {
    return await sendRule(ctx.db, ctx.tenantId, key, send)
  } catch (error) {
    console.error("[notify]", key, error)
    return 0
  }
}

const seated = { status: { not: "CANCELLED" as const } }

/** Login ids of the students holding a place on a batch. */
export async function batchStudentUsers(db: TenantDb, batchId: string) {
  const rows = await db.enrolment.findMany({
    where: { batchId, ...seated, student: { userId: { not: null } } },
    select: { student: { select: { userId: true } } },
  })
  return rows.map((r) => r.student.userId!)
}

/**
 * A class was cancelled, moved, restored or got a link: tell the batch's
 * students, and its trainers unless they did it themselves.
 */
export async function notifyClassChange(
  ctx: Context,
  sessionId: string,
  change: string,
  link = "/student/timetable",
) {
  const s = await ctx.db.classSession.findFirst({
    where: { id: sessionId },
    select: {
      batchId: true,
      batch: {
        select: {
          code: true,
          trainers: { select: { trainer: { select: { userId: true } } } },
        },
      },
    },
  })
  if (!s) return 0
  const values = { batch_code: s.batch.code, change }
  const trainers = s.batch.trainers.flatMap(({ trainer }) =>
    trainer.userId && trainer.userId !== ctx.viewer?.membershipId
      ? [trainer.userId]
      : [],
  )
  const students = await notifyRule(ctx, "class-change", {
    userIds: await batchStudentUsers(ctx.db, s.batchId),
    values,
    link,
  })
  const staff = await notifyRule(ctx, "class-change", {
    userIds: trainers,
    values,
    link: `/trainer/classes/${sessionId}`,
  })
  return students + staff
}

/** A new assignment was published: tell the batch's students. */
export async function notifyAssignmentPublished(
  ctx: Context,
  assignmentId: string,
) {
  const a = await ctx.db.assignment.findFirst({
    where: { id: assignmentId },
    select: { batchId: true, title: true, dueAt: true },
  })
  if (!a) return 0
  return notifyRule(ctx, "assignment", {
    userIds: await batchStudentUsers(ctx.db, a.batchId),
    values: {
      assignment: a.title,
      due_date: formatDate(campusClock(a.dueAt).date),
    },
    link: "/student/assignments",
  })
}

/** Results were published: tell the students on the sheet and their parents. */
export async function notifyResultsPublished(ctx: Context, sheetId: string) {
  const s = await ctx.db.resultSheet.findFirst({
    where: { id: sheetId },
    select: {
      unit: true,
      batch: { select: { code: true } },
      results: {
        select: {
          student: {
            select: {
              userId: true,
              guardians: {
                where: { portalAccess: true },
                select: { guardian: { select: { userId: true } } },
              },
            },
          },
        },
      },
    },
  })
  if (!s) return 0
  const values = { exam: `${s.batch.code} ${s.unit}`, unit: s.unit }
  const people = s.results.map((r) => r.student)
  const students = await notifyRule(ctx, "marks", {
    userIds: people.flatMap((p) => p.userId ?? []),
    values,
    link: "/student/results",
  })
  const parents = await notifyRule(ctx, "marks", {
    userIds: people.flatMap((p) =>
      p.guardians.flatMap((g) => g.guardian.userId ?? []),
    ),
    values,
    link: "/parent/results",
  })
  return students + parents
}

// ---------- Daily reminders ----------

const isoDate = (d: Date) => d.toISOString().slice(0, 10)
const daysBetween = (from: string, to: string) =>
  Math.round(
    (new Date(`${to}T00:00:00Z`).getTime() -
      new Date(`${from}T00:00:00Z`).getTime()) /
      86_400_000,
  )

/**
 * Fee instalments due in 3 days or today, fees overdue (every 7 days), to
 * the student and to guardians with portal access;
 * assignments due tomorrow and not handed in, and attendance below 75%.
 * Safe to run more than once a day: each (rule, item, person, day) sends once.
 */
export async function runDailyReminders(tenantId: string, today: string) {
  const db = forTenant(tenantId)
  const sent = { fees: 0, overdue: 0, assignments: 0, attendance: 0 }

  // Fees: due soon or today, and overdue.
  const open = await db.instalment.findMany({
    where: {
      status: { in: ["DUE", "PARTIAL", "OVERDUE"] },
      dueOn: { lte: new Date(addDays(today, 3)) },
      invoice: {
        status: { in: ["ISSUED", "PARTIAL", "OVERDUE"] },
      },
    },
    select: {
      id: true,
      dueOn: true,
      amount: true,
      paid: true,
      lateFee: true,
      invoice: {
        select: {
          currency: true,
          student: {
            select: {
              name: true,
              userId: true,
              guardians: {
                where: { portalAccess: true },
                select: { guardian: { select: { userId: true } } },
              },
            },
          },
        },
      },
    },
  })
  for (const i of open) {
    const due = isoDate(i.dueOn)
    const owed = Number(i.amount) + Number(i.lateFee) - Number(i.paid)
    if (owed <= 0) continue
    const key: RuleKey | null =
      due === today || due === addDays(today, 3)
        ? "fee-due"
        : due < today && daysBetween(due, today) % 7 === 0
          ? "fee-overdue"
          : null
    if (!key) continue
    const { student, currency } = i.invoice
    const values = {
      student_name: student.name,
      amount: formatMoney(owed, currency),
      due_date: formatDate(due),
    }
    const guardians = student.guardians.map((g) => g.guardian.userId)
    let count = 0
    for (const [userIds, link] of [
      [[student.userId], "/student/fees"],
      [guardians, "/parent/fees"],
    ] as const)
      count += await sendRule(db, tenantId, key, {
        userIds: userIds.flatMap((id) => id ?? []),
        values,
        link,
        once: `${key}:${i.id}:${today}`,
      })
    if (!count) continue
    await db.instalment.update({
      where: { id: i.id },
      data: { remindedAt: new Date() },
    })
    if (key === "fee-due") sent.fees += count
    else sent.overdue += count
  }

  // Assignments due tomorrow that a student has not handed in.
  const tomorrow = addDays(today, 1)
  const due = await db.assignment.findMany({
    where: {
      status: "PUBLISHED",
      dueAt: {
        gte: campusInstant(tomorrow, "00:00"),
        lt: campusInstant(tomorrow, "24:00"),
      },
    },
    select: {
      id: true,
      title: true,
      dueAt: true,
      batchId: true,
      submissions: { select: { studentId: true } },
    },
  })
  for (const a of due) {
    const handedIn = new Set(a.submissions.map((s) => s.studentId))
    const places = await db.enrolment.findMany({
      where: {
        batchId: a.batchId,
        ...seated,
        student: { userId: { not: null } },
      },
      select: { studentId: true, student: { select: { userId: true } } },
    })
    sent.assignments += await sendRule(db, tenantId, "assignment-due", {
      userIds: places
        .filter((p) => !handedIn.has(p.studentId))
        .map((p) => p.student.userId!),
      values: {
        assignment: a.title,
        due_date: `${formatDate(tomorrow)} ${campusClock(a.dueAt).time}`,
      },
      link: "/student/assignments",
      once: `assignment-due:${a.id}:${today}`,
    })
  }

  // Attendance below the limit: once a week, and only in batches still
  // running that the student still holds a place on.
  const places = await db.enrolment.findMany({
    where: {
      status: { in: ["ACTIVE", "PENDING_PAYMENT"] },
      student: {
        status: { notIn: ["WITHDRAWN", "COMPLETED"] },
        userId: { not: null },
      },
      batch: {
        status: { not: "COMPLETED" },
        endDate: { gte: new Date(today) },
      },
    },
    select: { studentId: true, batchId: true },
  })
  const studying = new Set(places.map((p) => `${p.studentId}:${p.batchId}`))
  const attended = await db.attendance.findMany({
    where: {
      session: {
        status: { not: "CANCELLED" },
        batchId: { in: [...new Set(places.map((p) => p.batchId))] },
      },
      student: { userId: { not: null } },
    },
    select: {
      mark: true,
      session: { select: { batchId: true } },
      student: { select: { id: true, userId: true } },
    },
  })
  const marks = attended.filter((m) =>
    studying.has(`${m.student.id}:${m.session.batchId}`),
  )
  const week = startOfWeek(today)
  const label = {
    PRESENT: "Present",
    LATE: "Late",
    ABSENT: "Absent",
    EXCUSED: "Excused",
  } as const
  const byStudent = new Map<
    string,
    { userId: string; marks: (typeof label)[keyof typeof label][] }
  >()
  for (const m of marks) {
    const row = byStudent.get(m.student.id) ?? {
      userId: m.student.userId!,
      marks: [],
    }
    row.marks.push(label[m.mark])
    byStudent.set(m.student.id, row)
  }
  for (const [studentId, row] of byStudent) {
    const rate = attendanceRate(row.marks)
    if (rate === null || rate >= LOW_ATTENDANCE_LIMIT) continue
    sent.attendance += await sendRule(db, tenantId, "attendance", {
      userIds: [row.userId],
      values: { attendance: String(rate) },
      link: "/student/attendance",
      once: `attendance:${studentId}:${week}`,
    })
  }
  return sent
}
