import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { accountCodes, ageing } from "@/lib/accounting-rules"
import { addDays, campusToday } from "@/lib/time"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { resetDb } from "@/test/db-reset"
import { listAccounts, setUpStandardChartFor } from "./accounts"
import { listEntries, postVoucherFor, reverseEntryFor } from "./journal"
import { listBills, payBillFor, recordBillFor, saveVendorFor } from "./payables"

const today = campusToday()
const marketing = accountCodes.expenseFor("Marketing")

describe("payables", () => {
  let admin: Context
  let vendorId: string

  beforeEach(async () => {
    await resetDb()
    await seed(prisma, "Seed@12345")
    admin = await buildContext({ authUserId: SEED_ACCOUNTS.superAdmin.id })
    await setUpStandardChartFor(admin)
    const v = await saveVendorFor(admin, {
      name: "Al-Noor Printers",
      phone: "0300 6412233",
    })
    if (!v.ok) throw new Error(v.error)
    vendorId = v.data.id
  })

  const bill = (extra: Record<string, unknown> = {}) =>
    recordBillFor(admin, {
      vendorId,
      number: "ANP-2207",
      date: addDays(today, -60),
      due: addDays(today, -45),
      description: "Prospectus print run",
      amount: 68000,
      account: marketing,
      ...extra,
    })

  const balance = async (code: string) =>
    (await listAccounts(admin)).find((a) => a.code === code)?.balance

  it("posts a bill as Dr its expense account, Cr Accounts payable, once per vendor number", async () => {
    expect(await bill()).toMatchObject({ ok: true })
    const [entry] = await listEntries(admin)
    expect(entry?.lines.map((l) => [l.account, l.debit, l.credit])).toEqual([
      [marketing, 68000, 0],
      [accountCodes.payables, 0, 68000],
    ])
    expect(await bill()).toMatchObject({
      ok: false,
      error: "Bill ANP-2207 from this vendor is already entered.",
    })
  })

  it("pays a bill in part, refuses more than is open, and puts it in the right ageing bucket", async () => {
    const b = await bill()
    if (!b.ok) throw new Error(b.error)
    expect(
      await payBillFor(admin, {
        billId: b.data.id,
        amount: 40000,
        method: "Cheque",
        date: today,
      }),
    ).toMatchObject({ ok: true, data: { status: "Part paid" } })
    expect(
      await payBillFor(admin, {
        billId: b.data.id,
        amount: 30000,
        method: "Cheque",
        date: today,
      }),
    ).toMatchObject({
      ok: false,
      error: expect.stringContaining("outstanding"),
    })
    expect(await balance(accountCodes.payables)).toBe(28000)
    expect(await balance(accountCodes.bank)).toBe(-40000)

    const [row] = await listBills(admin)
    expect(row).toMatchObject({ total: 68000, paid: 40000, paidOn: today })
    const buckets = ageing(
      [{ due: row!.due, outstanding: row!.total - row!.paid }],
      today,
    )
    expect(buckets["31–60"]).toBe(28000)

    await postVoucherFor(admin, {
      kind: "CRV",
      date: today,
      narration: "Opening cash",
      lines: [
        { account: accountCodes.cash, debit: 28000, credit: 0 },
        { account: accountCodes.capital, debit: 0, credit: 28000 },
      ],
    })
    expect(
      await payBillFor(admin, {
        billId: b.data.id,
        amount: 28000,
        method: "Cash",
        date: today,
      }),
    ).toMatchObject({ ok: true, data: { status: "Paid" } })
    expect(await balance(accountCodes.payables)).toBe(0)
  })

  it("reverses a payment voucher by taking it off the bill, never the bill's own voucher", async () => {
    const b = await bill()
    if (!b.ok) throw new Error(b.error)
    const pay = (amount: number) =>
      payBillFor(admin, {
        billId: b.data.id,
        amount,
        method: "Cheque",
        date: today,
      })
    const undo = (entryId: string) =>
      reverseEntryFor(admin, { entryId, date: today, reason: "Wrong amount" })
    expect(await pay(40000)).toMatchObject({ ok: true })
    expect(await pay(28000)).toMatchObject({ data: { status: "Paid" } })
    const [own, first, second] = await listEntries(admin)
    expect(await undo(own!.id)).toMatchObject({
      ok: false,
      error: expect.stringContaining("Delete the bill"),
    })

    expect(await undo(second!.id)).toMatchObject({ ok: true })
    expect((await listBills(admin))[0]).toMatchObject({ paid: 40000 })
    expect(await balance(accountCodes.payables)).toBe(28000)
    expect(await undo(first!.id)).toMatchObject({ ok: true })
    expect((await listBills(admin))[0]).toMatchObject({ paid: 0 })
    expect(await balance(accountCodes.payables)).toBe(68000)
    expect(await balance(accountCodes.bank)).toBe(0)

    // The reversals themselves can't be reversed, and the bill can be paid again.
    const reversal = (await listEntries(admin)).at(-1)!
    expect(await undo(reversal.id)).toMatchObject({ ok: false })
    expect(await pay(68000)).toMatchObject({ data: { status: "Paid" } })
  })

  it("refuses a bill to a balance-sheet account", async () => {
    expect(
      await bill({ number: "X-1", account: accountCodes.cash }),
    ).toMatchObject({
      ok: false,
      error: "Choose an active expense account.",
    })
  })
})
