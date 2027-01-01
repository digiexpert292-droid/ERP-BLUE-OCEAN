import "server-only"
import { z } from "zod"
import {
  accountError,
  accountTypes,
  balanceOf,
  financialYearFor,
  isSystemAccount,
  standardChart,
  standardCostCentres,
  type AccountType,
  type CostCentreKind,
} from "@/lib/accounting-rules"
import { campusToday } from "@/lib/time"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantDb, TenantTx } from "@/server/db/tenant-scope"
import { requirePermission } from "@/server/guards/guards"

// The chart of accounts, cost centres and financial years. Nothing is seeded:
// an institute starts from the standard chart with one action and edits it.
// Permission row: "expenses" (Expenses & payroll); module lock: "accounting".

const iso = (d: Date) => d.toISOString().slice(0, 10)
const num = (v: unknown) => Number(v)

const typeEnum = {
  Asset: "ASSET",
  Liability: "LIABILITY",
  Equity: "EQUITY",
  Income: "INCOME",
  Expense: "EXPENSE",
} as const satisfies Record<AccountType, string>
const typeLabel = Object.fromEntries(
  Object.entries(typeEnum).map(([label, value]) => [value, label]),
) as Record<(typeof typeEnum)[AccountType], AccountType>
const kindEnum = { Campus: "CAMPUS", Department: "DEPARTMENT" } as const
const kindLabel = { CAMPUS: "Campus", DEPARTMENT: "Department" } as const

export const write = {
  module: "accounting" as const,
  permission: { module: "expenses" as const, level: "full" as const },
}

/** Reads need the accounting view; HR has it read-only. */
export const requireBooks = (ctx: Context) =>
  requirePermission(ctx, "expenses", "view")

// ---- Accounts ----

export type AccountRow = {
  code: string
  name: string
  type: AccountType
  parentCode: string | null
  isBank: boolean
  isCash: boolean
  active: boolean
  /** In the account's normal direction (debit for assets and expenses), PKR. */
  balance: number
  /** Has journal lines, so its type can no longer change. */
  used: boolean
}

/** Debit and credit totals per account code, from every posted line. */
async function totalsByAccount(db: TenantDb | TenantTx, tenantId: string) {
  const rows = await db.journalLine.groupBy({
    by: ["accountCode"],
    where: { entry: { tenantId } },
    _sum: { debit: true, credit: true },
  })
  return new Map(
    rows.map((r) => [
      r.accountCode,
      { debit: num(r._sum.debit), credit: num(r._sum.credit) },
    ]),
  )
}

export async function listAccounts(ctx: Context): Promise<AccountRow[]> {
  await requireBooks(ctx)
  const [accounts, totals] = await Promise.all([
    ctx.db.ledgerAccount.findMany({ orderBy: { code: "asc" } }),
    totalsByAccount(ctx.db, ctx.tenantId),
  ])
  return accounts.map((a) => {
    const t = totals.get(a.code)
    const type = typeLabel[a.type]
    return {
      code: a.code,
      name: a.name,
      type,
      parentCode: a.parentCode,
      isBank: a.isBank,
      isCash: a.isCash,
      active: a.active,
      balance: t ? balanceOf(type, t.debit, t.credit) : 0,
      used: !!t,
    }
  })
}

/** Refuses a posting until the institute has set up its chart. */
export async function requireChart(tx: TenantTx | TenantDb): Promise<void> {
  if (!(await tx.ledgerAccount.count()))
    throw new ActionError("Set up the chart of accounts first.")
}

export function setUpStandardChartFor(
  ctx: Context,
): Promise<
  ActionResult<{ accounts: number; costCentres: number; year: string }>
> {
  return runAction(
    ctx,
    {
      ...write,
      input: z.object({}),
      audit: (_input, r) => ({
        action: "create",
        module: "accounting",
        recordType: "chart_of_accounts",
        recordId: ctx.tenantId,
        summary: `Standard chart set up: ${r.accounts} accounts, ${r.costCentres} cost centres, ${r.year}`,
      }),
    },
    async ({ tx }) => {
      if (await tx.ledgerAccount.count())
        throw new ActionError("The chart of accounts is already set up.")
      await tx.ledgerAccount.createMany({
        data: standardChart.map((a) => ({
          tenantId: ctx.tenantId,
          code: a.code,
          name: a.name,
          type: typeEnum[a.type],
          parentCode: a.parent ?? null,
          isBank: !!a.isBank,
          isCash: !!a.isCash,
        })),
      })
      const existing = new Set(
        (await tx.costCentre.findMany({ select: { code: true } })).map(
          (c) => c.code,
        ),
      )
      const centres = standardCostCentres.filter((c) => !existing.has(c.code))
      await tx.costCentre.createMany({
        data: centres.map((c) => ({
          tenantId: ctx.tenantId,
          code: c.code,
          name: c.name,
          kind: kindEnum[c.kind],
        })),
      })
      const fy = financialYearFor(campusToday())
      const year = await tx.financialYear.findFirst({
        where: {
          startsOn: { lte: new Date(fy.startsOn) },
          endsOn: { gte: new Date(fy.startsOn) },
        },
        select: { name: true },
      })
      if (!year)
        await tx.financialYear.create({
          data: {
            tenantId: ctx.tenantId,
            name: fy.name,
            startsOn: new Date(fy.startsOn),
            endsOn: new Date(fy.endsOn),
          },
        })
      return {
        accounts: standardChart.length,
        costCentres: centres.length,
        year: year?.name ?? fy.name,
      }
    },
    {},
  )
}

export const accountSchema = z.object({
  /** True when adding; false when editing the account with this code. */
  isNew: z.boolean(),
  code: z.string().trim(),
  name: z.string().trim().max(120),
  type: z.enum(
    accountTypes as [AccountType, ...AccountType[]],
    "Choose the account type.",
  ),
  kind: z.enum(["Ordinary", "Bank", "Cash"]).default("Ordinary"),
  active: z.boolean().default(true),
})

export function saveAccountFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ code: string }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: accountSchema,
      audit: (input) => ({
        action: input.isNew ? "create" : "update",
        module: "accounting",
        recordType: "ledger_account",
        recordId: input.code,
        summary: `Account ${input.code} ${input.isNew ? "added" : "updated"}: ${input.name}${input.active ? "" : " (inactive)"}`,
      }),
    },
    async ({ tx }, input) => {
      const flags = {
        isBank: input.kind === "Bank",
        isCash: input.kind === "Cash",
      }
      if (input.isNew) {
        const codes = (
          await tx.ledgerAccount.findMany({ select: { code: true } })
        ).map((a) => a.code)
        const problem = accountError(input, codes)
        if (problem) throw new ActionError(problem)
        await tx.ledgerAccount.create({
          data: {
            tenantId: ctx.tenantId,
            code: input.code,
            name: input.name,
            type: typeEnum[input.type],
            ...flags,
            active: input.active,
          },
        })
        return { code: input.code }
      }
      const account = await tx.ledgerAccount.findFirst({
        where: { code: input.code },
      })
      if (!account) throw new ActionError("This account no longer exists.")
      if (!input.name) throw new ActionError("Give the account a name.")
      const t = (await totalsByAccount(tx, ctx.tenantId)).get(account.code)
      if (isSystemAccount(account.code)) {
        // Switched off or retyped, fee receipts, expenses and payroll would stop posting.
        if (!input.active && account.active)
          throw new ActionError(
            `The app posts to account ${account.code} by itself, so it can't be switched off. You can rename it.`,
          )
        if (
          typeEnum[input.type] !== account.type ||
          flags.isBank !== account.isBank ||
          flags.isCash !== account.isCash
        )
          throw new ActionError(
            `The app posts to account ${account.code} by itself, so only its name can change.`,
          )
      }
      if (t && typeEnum[input.type] !== account.type)
        throw new ActionError(
          "This account has postings, so its type cannot change.",
        )
      if (!input.active && account.active && t && t.debit !== t.credit)
        throw new ActionError(
          `Account ${account.code} still has a balance. Move it to another account with a journal voucher first.`,
        )
      await tx.ledgerAccount.update({
        where: { id: account.id },
        data: {
          name: input.name,
          type: typeEnum[input.type],
          ...flags,
          active: input.active,
        },
      })
      return { code: account.code }
    },
    raw,
  )
}

// ---- Cost centres ----

export type CostCentreRow = {
  id: string
  code: string
  name: string
  kind: CostCentreKind
}

export async function listCostCentres(ctx: Context): Promise<CostCentreRow[]> {
  await requireBooks(ctx)
  const rows = await ctx.db.costCentre.findMany({ orderBy: { code: "asc" } })
  return rows.map((c) => ({
    id: c.id,
    code: c.code,
    name: c.name,
    kind: kindLabel[c.kind],
  }))
}

export const costCentreSchema = z.object({
  id: z.string().default(""),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{2,10}$/, "Use 2 to 10 letters or digits for the code."),
  name: z.string().trim().min(2, "Give the cost centre a name.").max(120),
  kind: z.enum(["Campus", "Department"]),
})

export function saveCostCentreFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: costCentreSchema,
      audit: (input, r) => ({
        action: input.id ? "update" : "create",
        module: "accounting",
        recordType: "cost_centre",
        recordId: r.id,
        summary: `Cost centre ${input.code} ${input.id ? "updated" : "added"}: ${input.name}`,
      }),
    },
    async ({ tx }, input) => {
      const clash = await tx.costCentre.findFirst({
        where: {
          code: input.code,
          ...(input.id ? { id: { not: input.id } } : {}),
        },
        select: { id: true },
      })
      if (clash) throw new ActionError(`Code ${input.code} is already used.`)
      const data = {
        code: input.code,
        name: input.name,
        kind: kindEnum[input.kind],
      }
      if (input.id) {
        const found = await tx.costCentre.findFirst({
          where: { id: input.id },
          select: { id: true },
        })
        if (!found) throw new ActionError("This cost centre no longer exists.")
        return tx.costCentre.update({
          where: { id: found.id },
          data,
          select: { id: true },
        })
      }
      return tx.costCentre.create({
        data: { tenantId: ctx.tenantId, ...data },
        select: { id: true },
      })
    },
    raw,
  )
}

export const deleteAccountSchema = z.object({ code: z.string().min(1) })

/**
 * Deletes an account nothing has used yet (a typo, a duplicate). An account
 * with postings, a budget or a bank statement keeps its history: switch it
 * off instead. The app's own accounts are never deleted.
 */
export function deleteAccountFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ code: string }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: deleteAccountSchema,
      audit: (input) => ({
        action: "delete",
        module: "accounting",
        recordType: "ledger_account",
        recordId: input.code,
        summary: `Account ${input.code} deleted`,
      }),
    },
    async ({ tx }, { code }) => {
      const account = await tx.ledgerAccount.findFirst({
        where: { code },
        select: { id: true },
      })
      if (!account) throw new ActionError("This account no longer exists.")
      if (isSystemAccount(code))
        throw new ActionError(
          "The app posts to this account by itself, so it can't be deleted. You can rename it.",
        )
      const [lines, budgets, statement, heads] = await Promise.all([
        tx.journalLine.count({
          where: { accountCode: code, entry: { tenantId: ctx.tenantId } },
        }),
        tx.budget.count({ where: { accountCode: code } }),
        tx.bankStatementLine.count({ where: { accountCode: code } }),
        tx.feeHead.count({ where: { accountCode: code } }),
      ])
      if (lines + budgets + statement + heads > 0)
        throw new ActionError(
          "This account is already used in the books. Switch it off instead.",
        )
      await tx.ledgerAccount.delete({ where: { id: account.id } })
      return { code }
    },
    raw,
  )
}

export const deleteCostCentreSchema = z.object({ id: z.string().min(1) })

/** Deletes a cost centre that no voucher, asset or budget uses. */
export function deleteCostCentreFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: deleteCostCentreSchema,
      audit: (input) => ({
        action: "delete",
        module: "accounting",
        recordType: "cost_centre",
        recordId: input.id,
        summary: "Cost centre deleted",
      }),
    },
    async ({ tx }, { id }) => {
      const centre = await tx.costCentre.findFirst({
        where: { id },
        select: { id: true },
      })
      if (!centre) throw new ActionError("This cost centre no longer exists.")
      const [lines, assets, budgets] = await Promise.all([
        tx.journalLine.count({
          where: { costCentreId: id, entry: { tenantId: ctx.tenantId } },
        }),
        tx.fixedAsset.count({ where: { costCentreId: id } }),
        tx.budget.count({ where: { costCentreId: id } }),
      ])
      if (lines + assets + budgets > 0)
        throw new ActionError(
          "Vouchers, assets or budgets use this cost centre, so it can't be deleted.",
        )
      await tx.costCentre.delete({ where: { id } })
      return { id }
    },
    raw,
  )
}

// ---- Financial years ----

export type FinancialYearRow = {
  id: string
  name: string
  startsOn: string
  endsOn: string
  closed: boolean
}

export async function listFinancialYears(
  ctx: Context,
): Promise<FinancialYearRow[]> {
  await requireBooks(ctx)
  const rows = await ctx.db.financialYear.findMany({
    orderBy: { startsOn: "desc" },
  })
  return rows.map((y) => ({
    id: y.id,
    name: y.name,
    startsOn: iso(y.startsOn),
    endsOn: iso(y.endsOn),
    closed: !!y.closedAt,
  }))
}

/** The open year today falls in, or null before the chart is set up. */
export async function currentYear(
  ctx: Context,
): Promise<FinancialYearRow | null> {
  const today = campusToday()
  return (
    (await listFinancialYears(ctx)).find(
      (y) => !y.closed && y.startsOn <= today && y.endsOn >= today,
    ) ?? null
  )
}

/** Postings on or before this date are refused ("" when no year is closed). */
export async function closedUpTo(db: TenantDb | TenantTx): Promise<string> {
  const last = await db.financialYear.findFirst({
    where: { closedAt: { not: null } },
    orderBy: { endsOn: "desc" },
    select: { endsOn: true },
  })
  return last ? iso(last.endsOn) : ""
}
