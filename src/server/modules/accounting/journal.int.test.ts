import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { accountCodes } from "@/lib/accounting-rules"
import { campusToday } from "@/lib/time"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { resetDb } from "@/test/db-reset"
import { makeMember } from "@/test/factories"
import { listAccounts, setUpStandardChartFor } from "./accounts"
import { listEntries, postVoucherFor, reverseEntryFor } from "./journal"

const today = campusToday()
const yy = today.slice(2, 4)

/** Owner puts 100,000 into the bank. */
const capital = (extra: Record<string, unknown> = {}) => ({
  kind: "JV",
  date: today,
  narration: "Opening capital",
  lines: [
    { account: accountCodes.bank, debit: 100000, credit: 0 },
    { account: accountCodes.capital, debit: 0, credit: 100000 },
  ],
  ...extra,
})

describe("journal and vouchers", () => {
  let admin: Context

  beforeEach(async () => {
    await resetDb()
    await seed(prisma, "Seed@12345")
    admin = await buildContext({ authUserId: SEED_ACCOUNTS.superAdmin.id })
  })

  it("refuses a voucher before the chart is set up", async () => {
    expect(await postVoucherFor(admin, capital())).toMatchObject({
      ok: false,
      error: "Set up the chart of accounts first.",
    })
  })

  it("posts a balanced voucher and updates the account balances", async () => {
    await setUpStandardChartFor(admin)
    expect(await postVoucherFor(admin, capital())).toMatchObject({
      ok: true,
      data: { number: `JV-${yy}-00001` },
    })
    const accounts = await listAccounts(admin)
    expect(accounts.find((a) => a.code === accountCodes.bank)).toMatchObject({
      balance: 100000,
      used: true,
    })
    expect(accounts.find((a) => a.code === accountCodes.capital)?.balance).toBe(
      100000,
    )
    expect((await listEntries(admin))[0]).toMatchObject({
      source: "Manual",
      reversedBy: null,
    })
  })

  it("refuses an unbalanced voucher and one dated in a closed year", async () => {
    await setUpStandardChartFor(admin)
    const lines = capital().lines
    expect(
      await postVoucherFor(
        admin,
        capital({ lines: [lines[0], { ...lines[1], credit: 90000 }] }),
      ),
    ).toMatchObject({
      ok: false,
      error: expect.stringContaining("don't balance"),
    })

    await prisma.financialYear.create({
      data: {
        tenantId: admin.tenantId,
        name: "FY 2024–25",
        startsOn: new Date("2024-07-01"),
        endsOn: new Date("2025-06-30"),
        closedAt: new Date("2025-08-01"),
      },
    })
    expect(
      await postVoucherFor(admin, capital({ date: "2025-06-15" })),
    ).toMatchObject({
      ok: false,
      error: expect.stringContaining("closed financial year"),
    })
    expect(
      await postVoucherFor(
        admin,
        capital({ lines: [{ ...lines[0], account: "9999" }, lines[1]] }),
      ),
    ).toMatchObject({
      ok: false,
      error: "Account 9999 is not in the chart of accounts.",
    })
  })

  it("numbers vouchers posted at the same time one after the other, per kind", async () => {
    await setUpStandardChartFor(admin)
    const results = await Promise.all([
      postVoucherFor(admin, capital()),
      postVoucherFor(admin, capital()),
    ])
    expect(results.map((r) => (r.ok ? r.data.number : r.error)).sort()).toEqual(
      [`JV-${yy}-00001`, `JV-${yy}-00002`],
    )
    const cash = await postVoucherFor(admin, {
      kind: "CRV",
      date: today,
      narration: "Cash sale of old furniture",
      lines: [
        { account: accountCodes.cash, debit: 5000, credit: 0 },
        { account: "4200", debit: 0, credit: 5000, costCentre: "ADM" },
      ],
    })
    expect(cash).toMatchObject({
      ok: true,
      data: { number: `CRV-${yy}-00001` },
    })
  })

  it("reverses a voucher once, swapping every line", async () => {
    await setUpStandardChartFor(admin)
    const posted = await postVoucherFor(admin, capital())
    if (!posted.ok) throw new Error(posted.error)
    const reversal = await reverseEntryFor(admin, {
      entryId: posted.data.id,
      date: today,
      reason: "Posted twice",
    })
    expect(reversal).toMatchObject({
      ok: true,
      data: { number: `JV-${yy}-00002` },
    })
    const [original, rev] = await listEntries(admin)
    expect(original?.reversedBy).toBe(`JV-${yy}-00002`)
    expect(rev?.lines.map((l) => [l.account, l.debit, l.credit])).toEqual([
      [accountCodes.bank, 0, 100000],
      [accountCodes.capital, 100000, 0],
    ])
    expect(
      (await listAccounts(admin)).find((a) => a.code === accountCodes.bank)
        ?.balance,
    ).toBe(0)
    expect(
      await reverseEntryFor(admin, {
        entryId: posted.data.id,
        date: today,
        reason: "Again",
      }),
    ).toMatchObject({ ok: false, error: `JV-${yy}-00001 is already reversed.` })
  })

  it("refuses paying out more cash than is in hand, but allows reversing a receipt", async () => {
    await setUpStandardChartFor(admin)
    const pay = (amount: number) =>
      postVoucherFor(admin, {
        kind: "CPV",
        date: today,
        narration: "Tea and snacks",
        lines: [
          { account: accountCodes.cash, debit: 0, credit: amount },
          { account: accountCodes.generalExpenses, debit: amount, credit: 0 },
        ],
      })
    const refused = await pay(2000)
    expect(refused.ok).toBe(false)
    expect(!refused.ok && refused.error).toContain("Not enough cash")

    const received = await postVoucherFor(admin, {
      kind: "CRV",
      date: today,
      narration: "Opening cash",
      lines: [
        { account: accountCodes.cash, debit: 5000, credit: 0 },
        { account: accountCodes.capital, debit: 0, credit: 5000 },
      ],
    })
    if (!received.ok) throw new Error(received.error)
    expect(await pay(5000)).toMatchObject({ ok: true })
    expect((await pay(1)).ok).toBe(false)

    // Cash is now 0; cancelling the wrong receipt must still go through.
    expect(
      await reverseEntryFor(admin, {
        entryId: received.data.id,
        date: today,
        reason: "Wrong receipt",
      }),
    ).toMatchObject({ ok: true })
  })

  it("lets HR read vouchers but not post", async () => {
    await setUpStandardChartFor(admin)
    const hr = await buildContext({ authUserId: await makeMember("hr") })
    expect(await listEntries(hr)).toEqual([])
    expect(await postVoucherFor(hr, capital())).toEqual({
      ok: false,
      error: "You don't have permission to do this.",
    })
  })
})
