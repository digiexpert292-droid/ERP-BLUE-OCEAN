import "server-only"
import { adminDelete } from "@/server/actions/admin-delete"
import { deletePerson } from "@/server/people/delete-person"
import { format } from "date-fns"
import { z } from "zod"
import {
  defaultTrainerSwitches,
  trainerPermissions,
  type TrainerPermissionKey,
} from "@/lib/rbac"
import { campusToday } from "@/lib/time"
import { leftOn, salaryRule, trainerFields } from "@/lib/validators/people"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantTx } from "@/server/db/tenant-scope"
import {
  requirePermission,
  canManageAccess,
  requireAccessManager,
} from "@/server/guards/guards"
import { hoursTaught } from "@/server/modules/hr/attendance"
import { batchClash } from "@/server/modules/schedule/slots"
import { leavingDate } from "@/server/people/leaving"
import { assertLoginFree, inviteLogin, syncLogin } from "@/server/people/logins"

// Trainers: the list, Add trainer (invited login with permission switches and
// batches), the profile, Edit, permissions, and batch assignment.
// Permission row: "staff" (Staff & HR); batch assignment also counts as
// "courses" (Courses & batches) work.

export type TrainerStatusLabel = "Active" | "On leave" | "Inactive" | "Invited"

const statusLabel = {
  ACTIVE: "Active",
  ON_LEAVE: "On leave",
  INACTIVE: "Inactive",
} as const
const fromStatus = {
  Active: "ACTIVE",
  "On leave": "ON_LEAVE",
  Inactive: "INACTIVE",
} as const
const contractLabel = { FULL_TIME: "Full-time", VISITING: "Visiting" } as const
const fromContract = { "Full-time": "FULL_TIME", Visiting: "VISITING" } as const
const modeLabel = {
  FULL_TIME: "Full-time",
  PART_TIME: "Part-time",
  BLENDED: "Blended",
} as const
const weekday = {
  MON: "Mon",
  TUE: "Tue",
  WED: "Wed",
  THU: "Thu",
  FRI: "Fri",
  SAT: "Sat",
  SUN: "Sun",
} as const

const seated = { status: { not: "CANCELLED" as const } }
/** A batch that has not finished yet. */
const notFinished = () => ({ endDate: { gte: new Date(campusToday()) } })
const dayLabel = (d: Date) =>
  format(
    new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()),
    "dd MMM yyyy",
  )

/** An invited trainer who has not set a password yet shows as "Invited". */
function trainerStatus(
  status: keyof typeof statusLabel,
  user: { status: string } | null,
): TrainerStatusLabel {
  if (status === "ACTIVE" && user?.status === "INVITED") return "Invited"
  return statusLabel[status]
}

export type TrainerListRow = {
  id: string
  name: string
  email: string
  type: string
  subjects: string
  batches: string
  batchCount: number
  /** Hours of completed classes this month. */
  hours: number
  city: string
  status: TrainerStatusLabel
}

export async function listTrainers(ctx: Context): Promise<TrainerListRow[]> {
  await requirePermission(ctx, "staff", "view")
  const [rows, taught] = await Promise.all([
    ctx.db.trainer.findMany({
      orderBy: { name: "asc" },
      include: {
        user: { select: { status: true } },
        batches: {
          orderBy: { batch: { code: "asc" } },
          select: { batch: { select: { code: true } } },
        },
      },
    }),
    hoursTaught(ctx.db, campusToday().slice(0, 7)),
  ])
  return rows.map((t) => ({
    id: t.id,
    name: t.name,
    email: t.email,
    type: contractLabel[t.contractType],
    subjects: t.subjects,
    batches: t.batches.map((b) => b.batch.code).join(", "),
    batchCount: t.batches.length,
    hours: t.userId ? (taught.get(t.userId) ?? 0) : 0,
    city: t.city ?? "",
    status: trainerStatus(t.status, t.user),
  }))
}

export type AssignableBatch = {
  id: string
  code: string
  detail: string
  trainers: number
}

/** Batches that have not finished, for Add trainer and Assign trainer. */
export async function assignableBatches(
  ctx: Context,
): Promise<AssignableBatch[]> {
  await requirePermission(ctx, "staff", "view")
  const rows = await ctx.db.batch.findMany({
    where: notFinished(),
    orderBy: { code: "asc" },
    select: {
      id: true,
      code: true,
      mode: true,
      course: { select: { name: true } },
      intake: { select: { name: true } },
      _count: { select: { trainers: true } },
    },
  })
  return rows.map((b) => ({
    id: b.id,
    code: b.code,
    detail: `${b.course.name} · ${b.intake.name} · ${modeLabel[b.mode]}`,
    trainers: b._count.trainers,
  }))
}

export type TrainerProfile = {
  id: string
  name: string
  email: string
  phone: string
  qualification: string
  subjects: string
  type: "Full-time" | "Visiting"
  ratePerHour: number
  monthlySalary: number | null
  city: string
  /** The trainer's membership; HR and payroll key on it. */
  userId: string | null
  status: TrainerStatusLabel
  /** Employment status for the edit form (Invited is a login state, not this). */
  employment: "Active" | "On leave" | "Inactive"
  joined: string
  /** Joining date for the edit form (YYYY-MM-DD). */
  joinedOn: string
  /** Last working day, or "". */
  leftOn: string
  switches: Record<TrainerPermissionKey, boolean>
  batches: {
    id: string
    code: string
    course: string
    intake: string
    mode: string
    students: number
    isMain: boolean
    coTrained: boolean
    room: string
  }[]
  slots: {
    id: string
    day: string
    start: string
    end: string
    batch: string
    room: string
  }[]
}

export async function getTrainer(
  ctx: Context,
  id: string,
): Promise<TrainerProfile | null> {
  await requirePermission(ctx, "staff", "view")
  return loadTrainer(ctx, { id })
}

/** The signed-in trainer's own record (Trainer portal › My profile). */
export async function getOwnTrainer(
  ctx: Context,
): Promise<TrainerProfile | null> {
  const userId = ctx.viewer?.membershipId
  if (!userId) return null
  return loadTrainer(ctx, { userId })
}

async function loadTrainer(
  ctx: Context,
  where: { id: string } | { userId: string },
): Promise<TrainerProfile | null> {
  const t = await ctx.db.trainer.findFirst({
    where,
    include: {
      user: {
        select: {
          status: true,
          switches: { select: { key: true, enabled: true } },
        },
      },
      batches: {
        orderBy: { batch: { code: "asc" } },
        select: {
          isMain: true,
          batch: {
            select: {
              id: true,
              code: true,
              mode: true,
              course: { select: { name: true } },
              intake: { select: { name: true } },
              room: { select: { name: true } },
              _count: {
                select: { enrolments: { where: seated }, trainers: true },
              },
              slots: {
                orderBy: [{ weekday: "asc" }, { startTime: "asc" }],
                include: { room: { select: { name: true } } },
              },
            },
          },
        },
      },
    },
  })
  if (!t) return null

  const saved = Object.fromEntries(
    (t.user?.switches ?? []).map((s) => [s.key, s.enabled]),
  )
  return {
    id: t.id,
    name: t.name,
    email: t.email,
    phone: t.phone,
    qualification: t.qualification,
    subjects: t.subjects,
    type: contractLabel[t.contractType],
    ratePerHour: Number(t.ratePerHour),
    monthlySalary: t.monthlySalary === null ? null : Number(t.monthlySalary),
    city: t.city ?? "",
    userId: t.userId,
    status: trainerStatus(t.status, t.user),
    employment: statusLabel[t.status],
    joined: dayLabel(t.joinedOn),
    joinedOn: t.joinedOn.toISOString().slice(0, 10),
    leftOn: t.leftOn ? t.leftOn.toISOString().slice(0, 10) : "",
    switches: { ...defaultTrainerSwitches(), ...saved },
    batches: t.batches.map(({ isMain, batch: b }) => ({
      id: b.id,
      code: b.code,
      course: b.course.name,
      intake: b.intake.name,
      mode: modeLabel[b.mode],
      students: b._count.enrolments,
      isMain,
      coTrained: b._count.trainers > 1,
      room: b.room?.name ?? "—",
    })),
    slots: t.batches.flatMap(({ batch: b }) =>
      b.slots.map((s) => ({
        id: s.id,
        day: weekday[s.weekday],
        start: s.startTime,
        end: s.endTime,
        batch: b.code,
        room: s.room?.name ?? b.room?.name ?? "—",
      })),
    ),
  }
}

/** Trainers that can be added to a batch (Batch › Assign trainer). */
export async function trainerChoices(ctx: Context) {
  await requirePermission(ctx, "courses", "view")
  return ctx.db.trainer.findMany({
    where: { status: { not: "INACTIVE" } },
    orderBy: { name: "asc" },
    select: { id: true, name: true, subjects: true },
  })
}

const switchesSchema = z
  .record(z.string(), z.boolean())
  .transform(
    (s) =>
      Object.fromEntries(
        trainerPermissions.map((p) => [p.key, s[p.key] ?? p.default]),
      ) as Record<TrainerPermissionKey, boolean>,
  )

export const newTrainerSchema = trainerFields
  .extend({
    switches: switchesSchema,
    batchIds: z.array(z.string()).max(50),
  })
  .refine(...salaryRule)

/** The stored monthly salary: full-time only, null for a visiting trainer. */
const salaryOf = (v: { type: string; monthlySalary: string }) =>
  v.type === "Full-time" ? Number(v.monthlySalary) : null

export const editTrainerSchema = trainerFields
  .extend({
    id: z.string().min(1),
    status: z.enum(["Active", "On leave", "Inactive"]),
    leftOn,
  })
  .refine(...salaryRule)

export const switchUpdateSchema = z.object({
  trainerId: z.string().min(1),
  switches: switchesSchema,
})

export const assignSchema = z.object({
  batchId: z.string().min(1, "Choose a batch."),
  trainerId: z.string().min(1, "Choose a trainer."),
})

const fieldError = (field: string, message: string) =>
  new ActionError(message, { [field]: [message] })

const staffWrite = {
  module: "core" as const,
  permission: { module: "staff" as const, level: "full" as const },
}

/** Adds a trainer to a batch; the batch's first trainer is its main trainer. */
async function assign(
  tx: TenantTx,
  tenantId: string,
  batchId: string,
  trainerId: string,
) {
  const batch = await tx.batch.findFirst({
    where: { id: batchId, ...notFinished() },
    select: { id: true, code: true, trainers: { select: { trainerId: true } } },
  })
  if (!batch)
    throw fieldError("batchId", "Choose a batch that has not finished.")
  if (batch.trainers.some((t) => t.trainerId === trainerId))
    throw fieldError("trainerId", "This trainer already teaches the batch.")
  await tx.batchTrainer.create({
    data: { tenantId, batchId, trainerId, isMain: batch.trainers.length === 0 },
  })
  const clash = await batchClash(tx, batchId, { trainerId })
  if (clash) throw fieldError("trainerId", `${batch.code}: ${clash}`)
  return batch
}

async function saveSwitches(
  tx: TenantTx,
  tenantId: string,
  userId: string,
  switches: Record<string, boolean>,
) {
  await tx.userSwitch.deleteMany({ where: { userId } })
  await tx.userSwitch.createMany({
    data: Object.entries(switches).map(([key, enabled]) => ({
      tenantId,
      userId,
      key,
      enabled,
    })),
  })
}

export function createTrainerFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string; userId: string }>> {
  return runAction(
    ctx,
    {
      ...staffWrite,
      input: newTrainerSchema,
      audit: (input, t) => ({
        action: "create",
        module: "staff",
        recordType: "trainer",
        recordId: t.id,
        summary: `Trainer added and invited: ${input.name}`,
      }),
    },
    async ({ tx }, input) => {
      const email = input.email.toLowerCase()
      // Only an admin picks the permissions; HR adds a trainer with the usual ones.
      const switches = (await canManageAccess(ctx))
        ? input.switches
        : defaultTrainerSwitches()
      const user = await inviteLogin(tx, ctx.tenantId, {
        name: input.name,
        email,
        phone: input.phone,
        roleKey: "trainer",
      })
      await saveSwitches(tx, ctx.tenantId, user.id, switches)

      const trainer = await tx.trainer.create({
        data: {
          tenantId: ctx.tenantId,
          userId: user.id,
          name: input.name,
          email,
          phone: input.phone,
          qualification: input.qualification,
          subjects: input.subjects,
          contractType: fromContract[input.type],
          ratePerHour: Number(input.ratePerHour),
          monthlySalary: salaryOf(input),
          city: input.city,
          joinedOn: new Date(input.joined ?? campusToday()),
        },
        select: { id: true },
      })
      for (const batchId of new Set(input.batchIds))
        await assign(tx, ctx.tenantId, batchId, trainer.id)
      return { id: trainer.id, userId: user.id }
    },
    raw,
  )
}

export function updateTrainerFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return runAction(
    ctx,
    {
      ...staffWrite,
      input: editTrainerSchema,
      audit: (input) => ({
        action: "update",
        module: "staff",
        recordType: "trainer",
        recordId: input.id,
        summary: `Trainer updated: ${input.name}`,
        changes: input,
      }),
    },
    async ({ tx }, input) => {
      const trainer = await tx.trainer.findFirst({
        where: { id: input.id },
        select: {
          id: true,
          userId: true,
          status: true,
          leftOn: true,
          joinedOn: true,
        },
      })
      if (!trainer) throw new ActionError("This trainer no longer exists.")
      const email = input.email.toLowerCase()
      await assertLoginFree(tx, email, input.phone, trainer.userId)

      await tx.trainer.update({
        where: { id: trainer.id },
        data: {
          name: input.name,
          email,
          phone: input.phone,
          qualification: input.qualification,
          subjects: input.subjects,
          contractType: fromContract[input.type],
          ratePerHour: Number(input.ratePerHour),
          monthlySalary: salaryOf(input),
          city: input.city,
          status: fromStatus[input.status],
          leftOn: leavingDate(input, trainer),
          ...(input.joined ? { joinedOn: new Date(input.joined) } : {}),
        },
      })
      if (trainer.userId)
        await syncLogin(tx, trainer.userId, {
          name: input.name,
          email,
          phone: input.phone,
          inactive: input.status === "Inactive",
        })
      return { id: trainer.id }
    },
    raw,
  )
}

export function setTrainerSwitchesFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return runAction(
    ctx,
    {
      ...staffWrite,
      input: switchUpdateSchema,
      audit: (input) => ({
        action: "update",
        module: "staff",
        recordType: "trainer",
        recordId: input.trainerId,
        summary: "Trainer permissions updated",
        changes: input.switches,
      }),
    },
    async ({ tx }, input) => {
      await requireAccessManager(ctx)
      const trainer = await tx.trainer.findFirst({
        where: { id: input.trainerId },
        select: { id: true, userId: true },
      })
      if (!trainer) throw new ActionError("This trainer no longer exists.")
      if (!trainer.userId)
        throw new ActionError("This trainer has no login yet.")
      await saveSwitches(tx, ctx.tenantId, trainer.userId, input.switches)
      return { id: trainer.id }
    },
    raw,
  )
}

const batchWrite = {
  module: "core" as const,
  permission: { module: "courses" as const, level: "full" as const },
}

export function assignTrainerFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ batchId: string; trainerId: string }>> {
  return runAction(
    ctx,
    {
      ...batchWrite,
      input: assignSchema,
      audit: (input) => ({
        action: "update",
        module: "courses",
        recordType: "batch",
        recordId: input.batchId,
        summary: "Trainer assigned to a batch",
        changes: input,
      }),
    },
    async ({ tx }, input) => {
      const trainer = await tx.trainer.findFirst({
        where: { id: input.trainerId, status: { not: "INACTIVE" } },
        select: { id: true },
      })
      if (!trainer) throw fieldError("trainerId", "Choose a trainer.")
      await assign(tx, ctx.tenantId, input.batchId, input.trainerId)
      return input
    },
    raw,
  )
}

export function unassignTrainerFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ batchId: string; trainerId: string }>> {
  return runAction(
    ctx,
    {
      ...batchWrite,
      input: assignSchema,
      audit: (input) => ({
        action: "update",
        module: "courses",
        recordType: "batch",
        recordId: input.batchId,
        summary: "Trainer removed from a batch",
        changes: input,
      }),
    },
    async ({ tx }, input) => {
      const link = await tx.batchTrainer.findFirst({
        where: { batchId: input.batchId, trainerId: input.trainerId },
        select: { isMain: true },
      })
      if (!link) throw new ActionError("This trainer does not teach the batch.")
      await tx.batchTrainer.deleteMany({
        where: { batchId: input.batchId, trainerId: input.trainerId },
      })
      // The next trainer becomes the main one when the main trainer leaves.
      if (link.isMain) {
        const next = await tx.batchTrainer.findFirst({
          where: { batchId: input.batchId },
          select: { trainerId: true },
        })
        if (next)
          await tx.batchTrainer.updateMany({
            where: { batchId: input.batchId, trainerId: next.trainerId },
            data: { isMain: true },
          })
      }
      return input
    },
    raw,
  )
}

/** Deletes a trainer added by mistake; anyone with history is refused. */
export const deleteTrainerFor = adminDelete(
  {
    module: "core",
    permission: "staff",
    recordType: "trainer",
    what: "Trainer",
  },
  async (ctx, id) => {
    const found = await ctx.tx.trainer.findFirst({
      where: { id },
      select: { id: true, name: true, userId: true },
    })
    if (!found) throw new ActionError("This trainer no longer exists.")
    await deletePerson(ctx, found, {
      instead: "Edit them and set the status to Inactive instead.",
      remove: () => ctx.tx.trainer.delete({ where: { id } }),
    })
    return found.name
  },
)
