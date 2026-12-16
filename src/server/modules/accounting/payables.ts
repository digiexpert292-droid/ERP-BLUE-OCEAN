import "server-only"
import { z } from "zod"
import {
  accountCodes,
  billError,
  billPaymentError,
  postings,
} from "@/lib/accounting-rules"
import { campusToday } from "@/lib/time"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import { requireBooks, write } from "./accounts"
import { postEntry, reverseEntryTx } from "./journal"

// Payables: vendors and their bills. A bill posts Dr its expense account,
// Cr Accounts payable; paying it (in part or full) posts Dr Accounts payable,
// Cr Cash or Bank. What is still owed, and how late, comes from the bills.

const iso = (d: Date) => d.toISOString().slice(0, 10)
const num = (v: unknown) => Number(v)

export const billPayMethods = ["Cheque", "Bank transfer", "Cash"] as const
export type BillPayMethod = (typeof billPayMethods)[number]
const methodEnum = {
  Cheque: "CHEQUE",
  "Bank transfer": "BANK_TRANSFER",
  Cash: "CASH",
} as const

export type VendorRow = {
  id: string
  name: string
  phone: string
  email?: string
  ntn?: string
}

export type BillRow = {
  id: string
  vendorId: string
  number: string
  date: string
  due: string
  description: string
  total: number
  paid: number
  /** Expense account the bill was posted to. */
  account: string
  costCentre?: string
  /** Last payment date. */
  paidOn?: string
}

type BillLine = {
  account: string
  description: string
  amount: number
  costCentre?: string
}

export async function listVendors(ctx: Context): Promise<VendorRow[]> {
  await requireBooks(ctx)
  const rows = await ctx.db.vendor.findMany({ orderBy: { name: "asc" } })
  return rows.map((v) => ({
    id: v.id,
    name: v.name,
    phone: v.phone ?? "",
    ...(v.email ? { email: v.email } : {}),
    ...(v.ntn ? { ntn: v.ntn } : {}),
  }))
}

export async function listBills(ctx: Context): Promise<BillRow[]> {
  await requireBooks(ctx)
  const rows = await ctx.db.bill.findMany({
    orderBy: [{ due: "asc" }, { number: "asc" }],
    select: {
      id: true,
      vendorId: true,
      number: true,
      date: true,
      due: true,
      lines: true,
      total: true,
      payments: {
        orderBy: { date: "asc" },
        select: { amount: true, date: true },
      },
    },
  })
  return rows.map((b) => {
    const line = (b.lines as BillLine[])[0]
    const last = b.payments.at(-1)
    return {
      id: b.id,
      vendorId: b.vendorId,
      number: b.number,
      date: iso(b.date),
      due: iso(b.due),
      description: line?.description ?? "Vendor bill",
      total: num(b.total),
      paid: b.payments.reduce((n, p) => n + num(p.amount), 0),
      account: line?.account ?? accountCodes.generalExpenses,
      ...(line?.costCentre ? { costCentre: line.costCentre } : {}),
      ...(last ? { paidOn: iso(last.date) } : {}),
    }
  })
}

// ---- Vendors ----

export const vendorSchema = z.object({
  id: z.string().default(""),
  name: z.string().trim().min(2, "Enter the vendor's name.").max(120),
  phone: z.string().trim().max(30).default(""),
  email: z.union([z.email("Enter a valid email."), z.literal("")]).default(""),
  ntn: z.string().trim().max(20).default(""),
})

export function saveVendorFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: vendorSchema,
      audit: (input, r) => ({
        action: input.id ? "update" : "create",
        module: "accounting",
        recordType: "vendor",
        recordId: r.id,
        summary: `Vendor ${input.id ? "updated" : "added"}: ${input.name}`,
      }),
    },
    async ({ tx }, input) => {
      const data = {
        name: input.name,
        phone: input.phone || null,
        email: input.email || null,
        ntn: input.ntn || null,
      }
      if (input.id) {
        const found = await tx.vendor.findFirst({
          where: { id: input.id },
          select: { id: true },
        })
        if (!found) throw new ActionError("This vendor no longer exists.")
        return tx.vendor.update({
          where: { id: found.id },
          data,
          select: { id: true },
        })
      }
      return tx.vendor.create({
        data: {
          tenantId: ctx.tenantId,
          payableAccount: accountCodes.payables,
          ...data,
        },
        select: { id: true },
      })
    },
    raw,
  )
}

// ---- Bills ----

export const billSchema = z.object({
  vendorId: z.string(),
  number: z.string().trim().max(40),
  date: z.iso.date("Enter the bill date."),
  due: z.iso.date("Enter the due date."),
  description: z.string().trim().max(200).default(""),
  amount: z.coerce.number(),
  account: z.string(),
  costCentre: z.string().trim().optional(),
})

export function recordBillFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string; voucher: string }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: billSchema,
      audit: (input, r) => ({
        action: "create",
        module: "accounting",
        recordType: "bill",
        recordId: r.id,
        summary: `Bill ${input.number} entered: ${input.amount} (${r.voucher})`,
      }),
    },
    async ({ tx }, input) => {
      const vendor = await tx.vendor.findFirst({
        where: { id: input.vendorId },
        select: { id: true, name: true, bills: { select: { number: true } } },
      })
      const problem = billError(
        input,
        vendor ? vendor.bills.map((b) => b.number) : [],
      )
      if (problem) throw new ActionError(problem)
      if (!vendor) throw new ActionError("Choose the vendor.")
      if (input.date > campusToday())
        throw new ActionError("The bill date cannot be in the future.")
      const account = await tx.ledgerAccount.findFirst({
        where: { code: input.account, type: "EXPENSE", active: true },
        select: { code: true },
      })
      if (!account) throw new ActionError("Choose an active expense account.")
      const description = input.description || "Vendor bill"
      const line: BillLine = {
        account: input.account,
        description,
        amount: input.amount,
        ...(input.costCentre ? { costCentre: input.costCentre } : {}),
      }
      const bill = await tx.bill.create({
        data: {
          tenantId: ctx.tenantId,
          vendorId: vendor.id,
          number: input.number.trim(),
          date: new Date(input.date),
          due: new Date(input.due),
          lines: [line],
          total: input.amount,
        },
        select: { id: true },
      })
      const entry = postings.bill({
        id: bill.id,
        date: input.date,
        vendorName: vendor.name,
        number: input.number.trim(),
        description,
        amount: input.amount,
        account: input.account,
        costCentre: input.costCentre,
      })
      const posted = await postEntry(tx, ctx, {
        ...entry,
        source: "Bills",
        sourceId: bill.id,
      })
      return { id: bill.id, voucher: posted.number }
    },
    raw,
  )
}

export const billPaymentSchema = z.object({
  billId: z.string().min(1),
  amount: z.coerce.number(),
  method: z.enum(billPayMethods),
  date: z.iso.date("Enter the payment date."),
})

export function payBillFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ voucher: string; status: "Part paid" | "Paid" }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: billPaymentSchema,
      audit: (input, r) => ({
        action: "create",
        module: "accounting",
        recordType: "bill_payment",
        recordId: input.billId,
        summary: `Bill paid: ${input.amount} by ${input.method} (${r.voucher})`,
      }),
    },
    async ({ tx }, input) => {
      if (input.date > campusToday())
        throw new ActionError("The payment date cannot be in the future.")
      // Updating the bill first locks its row, so two payments at once can't overpay it.
      const bill = await tx.bill
        .update({
          where: { id: input.billId },
          data: { status: "OPEN" },
          select: {
            id: true,
            number: true,
            total: true,
            vendor: { select: { name: true } },
            payments: { select: { amount: true } },
          },
        })
        .catch(() => null)
      if (!bill) throw new ActionError("This bill no longer exists.")
      const paid = bill.payments.reduce((n, p) => n + num(p.amount), 0)
      const left = num(bill.total) - paid
      const problem = billPaymentError(input.amount, left)
      if (problem) throw new ActionError(problem)
      const entry = postings.billPayment({
        billId: bill.id,
        date: input.date,
        amount: input.amount,
        method: input.method,
        vendorName: bill.vendor.name,
        billNumber: bill.number,
      })
      const posted = await postEntry(tx, ctx, {
        ...entry,
        source: "Bills",
        sourceId: bill.id,
      })
      await tx.billPayment.create({
        data: {
          tenantId: ctx.tenantId,
          billId: bill.id,
          date: new Date(input.date),
          amount: input.amount,
          method: methodEnum[input.method],
          entryId: posted.id,
        },
      })
      const status = input.amount >= left ? "PAID" : "PART_PAID"
      await tx.bill.update({ where: { id: bill.id }, data: { status } })
      return {
        voucher: posted.number,
        status: status === "PAID" ? "Paid" : "Part paid",
      }
    },
    raw,
  )
}

export const deleteVendorSchema = z.object({ id: z.string().min(1) })

/** Deletes a vendor with no bills. */
export function deleteVendorFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: deleteVendorSchema,
      audit: (input) => ({
        action: "delete",
        module: "accounting",
        recordType: "vendor",
        recordId: input.id,
        summary: "Vendor deleted",
      }),
    },
    async ({ tx }, { id }) => {
      const vendor = await tx.vendor.findFirst({
        where: { id },
        select: { id: true, _count: { select: { bills: true } } },
      })
      if (!vendor) throw new ActionError("This vendor no longer exists.")
      if (vendor._count.bills)
        throw new ActionError(
          "This vendor has bills, so it can't be deleted. Delete its unpaid bills first.",
        )
      await tx.vendor.delete({ where: { id } })
      return { id }
    },
    raw,
  )
}

export const deleteBillSchema = z.object({ id: z.string().min(1) })

/**
 * Deletes a bill nothing has been paid on: its posting is reversed in the
 * books (the reversal keeps the history), then the bill goes.
 */
export function deleteBillFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: deleteBillSchema,
      audit: (input) => ({
        action: "delete",
        module: "accounting",
        recordType: "bill",
        recordId: input.id,
        summary: "Unpaid bill deleted and its posting reversed",
      }),
    },
    async ({ tx }, { id }) => {
      const bill = await tx.bill.findFirst({
        where: { id },
        select: {
          id: true,
          date: true,
          _count: { select: { payments: true } },
        },
      })
      if (!bill) throw new ActionError("This bill no longer exists.")
      if (bill._count.payments)
        throw new ActionError(
          "Part of this bill is already paid, so it can't be deleted.",
        )
      const posting = await tx.journalEntry.findFirst({
        where: { source: "BILLS", sourceId: bill.id, reversedById: null },
        orderBy: { postedAt: "asc" },
        select: { id: true },
      })
      if (posting) {
        const today = campusToday()
        const billDay = bill.date.toISOString().slice(0, 10)
        await reverseEntryTx(
          tx,
          ctx,
          posting.id,
          billDay > today ? billDay : today,
          "bill deleted",
        )
      }
      await tx.bill.delete({ where: { id } })
      return { id }
    },
    raw,
  )
}
