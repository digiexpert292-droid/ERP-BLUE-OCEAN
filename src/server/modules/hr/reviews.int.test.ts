import { beforeEach, describe, expect, it } from "vitest"
import { appraisalYear } from "@/lib/hr-rules"
import { campusToday } from "@/lib/time"
import type { Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { saveContractFor } from "./contracts"
import { appraisals, onboarding, saveAppraisalFor } from "./reviews"
import { addStaff, hrWorld } from "./test-world"

const ratings = [4, 4, 5, 3, 4]

describe("onboarding and appraisals", () => {
  let admin: Context

  beforeEach(async () => {
    admin = await hrWorld()
  })

  it("lists the onboarding steps still open, from records HR keeps", async () => {
    const sara = await addStaff(admin, "Sara Malik")
    const open = (await onboarding(admin)).find((p) => p.userId === sara.userId)
    expect(open?.missing).toEqual(
      expect.arrayContaining(["Contract", "Signed copy", "Salary account"]),
    )

    const saved = await saveContractFor(admin, {
      userId: sara.userId,
      kind: "Permanent",
      designation: "Accounts officer",
      startDate: "2026-01-05",
      payBasis: "Monthly",
      salary: 95000,
      allowances: 0,
      noticeDays: 30,
      leavePolicy: { annual: 20, casual: 10, sick: 8 },
      bankAccount: "HBL 0012",
    })
    expect(saved.ok).toBe(true)
    const after = (await onboarding(admin)).find(
      (p) => p.userId === sara.userId,
    )
    expect(after?.missing).not.toContain("Contract")
    expect(after?.missing).not.toContain("Salary account")
    expect(after?.missing).toContain("Signed copy")
  })

  it("saves a draft, completes it, then keeps it final", async () => {
    const sara = await addStaff(admin, "Sara Malik")
    const year = appraisalYear(campusToday())
    let view = await appraisals(admin)
    expect(view.year).toBe(year)
    expect(view.rows.find((r) => r.userId === sara.userId)?.status).toBe("Due")

    const draft = {
      userId: sara.userId,
      ratings,
      comments: "",
      complete: false,
    }
    expect((await saveAppraisalFor(admin, draft)).ok).toBe(true)
    expect(
      (
        await saveAppraisalFor(admin, {
          ...draft,
          comments: "Good year",
          complete: true,
        })
      ).ok,
    ).toBe(true)
    view = await appraisals(admin)
    expect(view.rows.find((r) => r.userId === sara.userId)).toMatchObject({
      status: "Completed",
      score: 4,
      comments: "Good year",
    })
    expect(await prisma.appraisal.count()).toBe(1)

    expect(await saveAppraisalFor(admin, draft)).toEqual({
      ok: false,
      error: "This year's appraisal is already completed.",
    })
  })

  it("needs a 1–5 rating for each of the five points", async () => {
    const sara = await addStaff(admin, "Sara Malik")
    const res = await saveAppraisalFor(admin, {
      userId: sara.userId,
      ratings: [4, 4, 6, 3, 4],
      comments: "",
      complete: false,
    })
    expect(res.ok).toBe(false)
    expect(await prisma.appraisal.count()).toBe(0)
  })

  it("refuses someone who is not on HR", async () => {
    expect(
      await saveAppraisalFor(admin, {
        userId: "nobody",
        ratings,
        comments: "",
        complete: false,
      }),
    ).toEqual({ ok: false, error: "This person is not on HR." })
  })
})
