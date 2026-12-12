import { beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../../prisma/seed/seed"
import { accountCodes } from "@/lib/accounting-rules"
import { campusToday } from "@/lib/time"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { resetDb } from "@/test/db-reset"
import { currentYear, setUpStandardChartFor } from "./accounts"
import { listBudgets, saveBudgetsFor } from "./budgets"
import { recordExpenseFor } from "./expenses"
import { postVoucherFor } from "./journal"

const today = campusToday()
const rent = accountCodes.expenseFor("Rent & utilities")

describe("budgets", () => {
  let admin: Context
  let yearId: string

  beforeEach(async () => {
    await resetDb()
    await seed(prisma, "Seed@12345")
    admin = await buildContext({ authUserId: SEED_ACCOUNTS.superAdmin.id })
    await setUpStandardChartFor(admin)
    yearId = (await currentYear(admin))!.id
  })

  const line = async (code: string, centre: string | null = null) =>
    (await listBudgets(admin))?.lines.find(
      (l) => l.account === code && l.costCentre === centre,
    )

  it("lists every expense account with what was spent this year", async () => {
    await recordExpenseFor(admin, {
      category: "Rent & utilities",
      description: "Electricity",
      amount: 45000,
      method: "Bank transfer",
      spentOn: today,
    })
    expect(await line(rent)).toMatchObject({ budget: 0, actual: 45000 })
  })

  it("saves a budget once per account and centre, updating on a second save", async () => {
    expect(
      await saveBudgetsFor(admin, {
        yearId,
        lines: [{ accountCode: rent, amount: 600000 }],
      }),
    ).toEqual({ ok: true, data: { saved: 1, total: 600000 } })
    await saveBudgetsFor(admin, {
      yearId,
      lines: [{ accountCode: rent, amount: 650000 }],
    })
    expect(await prisma.budget.count()).toBe(1)
    expect((await line(rent))?.budget).toBe(650000)

    await postVoucherFor(admin, {
      kind: "BPV",
      date: today,
      narration: "Admin office rent",
      lines: [
        { account: rent, debit: 30000, credit: 0, costCentre: "ADM" },
        { account: accountCodes.bank, debit: 0, credit: 30000 },
      ],
    })
    await saveBudgetsFor(admin, {
      yearId,
      lines: [{ accountCode: rent, costCentre: "ADM", amount: 200000 }],
    })
    expect(await line(rent, "ADM")).toMatchObject({
      budget: 200000,
      actual: 30000,
    })

    await saveBudgetsFor(admin, {
      yearId,
      lines: [{ accountCode: rent, amount: 0 }],
    })
    expect((await line(rent))?.budget).toBe(0)
    expect(await prisma.budget.count()).toBe(1)
  })

  it("refuses a closed year and a balance-sheet account", async () => {
    expect(
      await saveBudgetsFor(admin, {
        yearId,
        lines: [{ accountCode: accountCodes.cash, amount: 1000 }],
      }),
    ).toMatchObject({
      ok: false,
      error: `Account ${accountCodes.cash} is not an income or expense account.`,
    })
    await prisma.financialYear.update({
      where: { id: yearId },
      data: { closedAt: new Date() },
    })
    expect(
      await saveBudgetsFor(admin, {
        yearId,
        lines: [{ accountCode: rent, amount: 1000 }],
      }),
    ).toMatchObject({
      ok: false,
      error: "This financial year is closed; its budgets can't change.",
    })
  })
})
