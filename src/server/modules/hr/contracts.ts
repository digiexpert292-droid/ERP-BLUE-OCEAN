import "server-only"
import { z } from "zod"
import {
  contractState,
  policyFrom,
  type ContractKind,
  type ContractRow,
  type ContractTerms,
} from "@/lib/hr-rules"
import { adminDelete } from "@/server/actions/admin-delete"
import { campusToday } from "@/lib/time"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantTx } from "@/server/db/tenant-scope"
import { isAdmin, requirePermission } from "@/server/guards/guards"
import { parseKey } from "@/server/storage/rules"
import { contractsOn, dateOf, isoDay, loadPeople } from "./people"

// Contracts: the terms payroll uses from their start date. Renewing adds a new
// row; earlier rows stay as history. A mistake is corrected on the row itself,
// or the row is deleted (admins). Nobody but an admin changes their own.
// Payslips keep their own figures, so neither touches past pay.
// Permission row: "staff" (full to save).

const kindLabel: Record<string, ContractKind> = {
  PERMANENT: "Permanent",
  FIXED_TERM: "Fixed term",
  VISITING: "Visiting",
}
const kindEnum = {
  Permanent: "PERMANENT",
  "Fixed term": "FIXED_TERM",
  Visiting: "VISITING",
} as const

export async function listContracts(ctx: Context): Promise<ContractRow[]> {
  await requirePermission(ctx, "staff", "view")
  const today = campusToday()
  const people = await loadPeople(ctx.db)
  const ids = people.map((p) => p.id)
  const [{ current, next }, all] = await Promise.all([
    contractsOn(ctx.db, today, ids),
    ctx.db.contract.findMany({
      where: { userId: { in: ids } },
      orderBy: [{ startDate: "desc" }, { createdAt: "desc" }],
    }),
  ])
  const num = (v: unknown) => (v == null ? undefined : Number(v))
  const termsOf = (c: (typeof all)[number]): ContractTerms => ({
    id: c.id,
    kind: kindLabel[c.kind]!,
    designation: c.designation,
    start: isoDay(c.startDate),
    end: c.endDate ? isoDay(c.endDate) : undefined,
    payBasis: c.payBasis === "HOURLY" ? "Hourly" : "Monthly",
    salary: num(c.salary),
    rate: num(c.hourlyRate),
    allowances: Number(c.allowances),
    noticeDays: c.noticeDays,
    leave: policyFrom(c.leavePolicy),
    bankAccount: c.bankAccount ?? "",
    fileKey: c.fileUrl ?? undefined,
    use:
      current.get(c.userId)?.id === c.id
        ? "In force"
        : isoDay(c.startDate) > today
          ? "Later"
          : "Past",
  })
  return people.map((p): ContractRow => {
    const stateNow = (end?: string) => {
      const state = contractState({ end }, today)
      // Already renewed: nothing to chase.
      return state === "Ending soon" && next.has(p.id) ? "Active" : state
    }
    const later = next.get(p.id)
    // A first contract that has not started yet is shown as it is.
    const c = current.get(p.id) ?? later
    const started = current.has(p.id)
    const end = c?.endDate ? isoDay(c.endDate) : undefined
    return {
      userId: p.id,
      name: p.name,
      designation: p.designation,
      href: p.href,
      personKind: p.kind,
      kind: c ? kindLabel[c.kind]! : null,
      start: c ? isoDay(c.startDate) : undefined,
      end,
      payBasis: p.payBasis,
      salary: p.salary,
      rate: p.rate,
      allowances: p.allowances,
      noticeDays: c?.noticeDays ?? 30,
      leave: policyFrom(c?.leavePolicy),
      bankAccount: p.bank,
      fileKey: c?.fileUrl ?? undefined,
      state: !c ? "No contract" : started ? stateNow(end) : "Not started",
      history: all.filter((x) => x.userId === p.id).map(termsOf),
      ...(later
        ? {
            next: {
              start: isoDay(later.startDate),
              payBasis: later.payBasis === "HOURLY" ? "Hourly" : "Monthly",
              salary: later.salary ? Number(later.salary) : undefined,
              rate: later.hourlyRate ? Number(later.hourlyRate) : undefined,
            },
          }
        : {}),
    }
  })
}

const isoDate = z.iso.date("Enter a valid date.")
const amount = z.coerce.number().min(0).max(100_000_000).optional()
const days = z.coerce.number().int().min(0).max(60)

export const contractSchema = z.object({
  /** Set to correct a saved contract; empty adds a new one. */
  id: z.string().optional(),
  userId: z.string().min(1, "Choose a person."),
  kind: z.enum(["Permanent", "Fixed term", "Visiting"]),
  designation: z.string().trim().min(2, "Enter the designation.").max(80),
  startDate: isoDate,
  endDate: isoDate.optional().or(z.literal("").transform(() => undefined)),
  payBasis: z.enum(["Monthly", "Hourly"]),
  salary: amount,
  hourlyRate: amount,
  allowances: z.coerce.number().min(0).max(10_000_000).default(0),
  noticeDays: z.coerce.number().int().min(0).max(365).default(30),
  leavePolicy: z.object({ annual: days, casual: days, sick: days }),
  bankAccount: z.string().trim().max(40).optional(),
  fileKey: z.string().max(255).optional(),
})

/** The staff record shows the end date of the latest terms. */
async function syncContractEnd(tx: TenantTx, userId: string) {
  const { current, next } = await contractsOn(tx, campusToday(), [userId])
  const latest = next.get(userId) ?? current.get(userId)
  if (latest)
    await tx.staffMember.updateMany({
      where: { userId },
      data: { contractEnd: latest.endDate },
    })
}

const notOwn = (ctx: Context, userId: string) => {
  if (userId === ctx.viewer!.membershipId && !isAdmin(ctx))
    throw new ActionError(
      "You can't change your own contract. Ask an admin to do it.",
    )
}

/** Adds a contract (new or renewal), or corrects one. Needs "staff" full. */
export function saveContractFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return runAction(
    ctx,
    {
      input: contractSchema,
      module: "hr",
      permission: { module: "staff", level: "full" },
      audit: (input, r) => ({
        action: input.id ? "update" : "create",
        module: "staff",
        recordType: "contract",
        recordId: r.id,
        summary: `Contract ${input.id ? "corrected" : "saved"}: ${input.kind}, from ${input.startDate}${input.endDate ? ` to ${input.endDate}` : ""}`,
        ...(input.id ? { changes: input } : {}),
      }),
    },
    async ({ tx }, input) => {
      notOwn(ctx, input.userId)
      if (input.payBasis === "Monthly" && !input.salary)
        throw new ActionError("Monthly pay needs a salary.", {
          salary: ["Enter the monthly salary."],
        })
      if (input.payBasis === "Hourly" && !input.hourlyRate)
        throw new ActionError("Hourly pay needs a rate.", {
          hourlyRate: ["Enter the hourly rate."],
        })
      if (input.kind === "Fixed term" && !input.endDate)
        throw new ActionError("A fixed-term contract needs an end date.", {
          endDate: ["Enter the end date."],
        })
      if (input.endDate && input.endDate <= input.startDate)
        throw new ActionError("The end date must be after the start date.", {
          endDate: ["Pick a date after the start."],
        })
      if (input.fileKey) {
        const key = parseKey(input.fileKey)
        if (
          !key ||
          key.tenantId !== ctx.tenantId ||
          key.area !== "staff-document"
        )
          throw new ActionError("Upload the signed copy again.")
      }
      const [person] = await loadPeople(tx, { userId: input.userId })
      if (!person) throw new ActionError("This person is not on HR.")

      const data = {
        kind: kindEnum[input.kind],
        designation: input.designation,
        startDate: dateOf(input.startDate),
        endDate: input.endDate ? dateOf(input.endDate) : null,
        payBasis:
          input.payBasis === "Hourly"
            ? ("HOURLY" as const)
            : ("MONTHLY" as const),
        salary: input.salary ?? null,
        hourlyRate: input.hourlyRate ?? null,
        allowances: input.allowances,
        noticeDays: input.noticeDays,
        leavePolicy: input.leavePolicy,
        bankAccount: input.bankAccount || null,
      }
      let id = input.id
      if (id) {
        const saved = await tx.contract.findFirst({
          where: { id, userId: input.userId },
          select: { id: true },
        })
        if (!saved) throw new ActionError("This contract no longer exists.")
        await tx.contract.update({
          where: { id },
          // Without a new upload the signed copy stays.
          data: {
            ...data,
            ...(input.fileKey ? { fileUrl: input.fileKey } : {}),
          },
        })
      } else
        id = (
          await tx.contract.create({
            data: {
              tenantId: ctx.tenantId,
              userId: input.userId,
              ...data,
              fileUrl: input.fileKey ?? null,
            },
            select: { id: true },
          })
        ).id
      await syncContractEnd(tx, input.userId)
      return { id }
    },
    raw,
  )
}

/** Deletes a contract entered by mistake. Payslips already made don't change. */
export const deleteContractFor = adminDelete(
  {
    module: "hr",
    permission: "staff",
    recordType: "contract",
    what: "Contract",
  },
  async ({ tx }, id) => {
    const found = await tx.contract.findFirst({
      where: { id },
      select: {
        userId: true,
        startDate: true,
        user: { select: { name: true } },
      },
    })
    if (!found) throw new ActionError("This contract no longer exists.")
    await tx.contract.delete({ where: { id } })
    await syncContractEnd(tx, found.userId)
    return `${found.user.name}, from ${isoDay(found.startDate)}`
  },
)
