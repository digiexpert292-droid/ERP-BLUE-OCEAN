import { beforeEach, describe, expect, it } from "vitest"
import { prisma } from "@/server/db/prisma"
import { lmsWorld, signInStudent, type LmsWorld } from "@/test/lms-fixture"
import { issueCandidates, issueCertificatesFor } from "./issue"
import { saveTemplateFor } from "./templates"

describe("issuing certificates", () => {
  let world: LmsWorld
  let ayesha: string

  beforeEach(async () => {
    world = await lmsWorld()
    ayesha = (await signInStudent(world, 1)).id
  })

  const template = async (needs: {
    needResults?: boolean
    needAttendance?: boolean
    needFees?: boolean
  }) => {
    const r = await saveTemplateFor(world.admin, {
      name: "HNC completion",
      heading: "Certificate of Completion",
      body: "{{student_name}} completed {{course}}.",
      accent: "navy",
      signatories: [{ name: "Ali Raza", role: "Principal" }],
      showQr: true,
      needResults: false,
      needAttendance: false,
      needFees: false,
      active: true,
      ...needs,
    })
    if (!r.ok) throw new Error(r.error)
    return r.data.id
  }

  it("skips students who miss a required check, with the reason", async () => {
    const results = await template({ needResults: true })
    const attendance = await template({ needAttendance: true })
    const r1 = await issueCertificatesFor(world.admin, {
      templateId: results,
      studentIds: [ayesha],
    })
    expect(r1).toMatchObject({
      ok: true,
      data: { issued: [], skipped: [{ reason: "Not eligible: results" }] },
    })
    const r2 = await issueCertificatesFor(world.admin, {
      templateId: attendance,
      studentIds: [ayesha],
    })
    expect(r2).toMatchObject({
      ok: true,
      data: { skipped: [{ reason: "Not eligible: attendance" }] },
    })
    const [c] = await issueCandidates(world.admin, {
      batchId: world.batchId,
    })
    expect(c).toMatchObject({
      results: { ok: false, detail: "0 of 2 units passed & published" },
      attendance: { ok: false, detail: "No classes yet" },
      fees: { ok: true, detail: "Cleared" },
    })
  })

  it("issues numbered certificates once per student and template", async () => {
    const id = await template({ needFees: true })
    const bilal = (await signInStudent(world, 2)).id
    const r = await issueCertificatesFor(world.admin, {
      templateId: id,
      studentIds: [ayesha, bilal],
    })
    if (!r.ok) throw new Error(r.error)
    const numbers = r.data.issued.map((x) => x.number)
    expect(numbers).toHaveLength(2)
    expect(new Set(numbers).size).toBe(2)
    for (const n of numbers) expect(n).toMatch(/CERT-\d{2}-\d{4}$/)
    const again = await issueCertificatesFor(world.admin, {
      templateId: id,
      studentIds: [ayesha],
    })
    expect(again).toMatchObject({
      ok: true,
      data: { issued: [], skipped: [{ reason: "Already issued" }] },
    })
  })

  it("gives one certificate when two issues race", async () => {
    const id = await template({})
    await Promise.all([
      issueCertificatesFor(world.admin, {
        templateId: id,
        studentIds: [ayesha],
      }),
      issueCertificatesFor(world.admin, {
        templateId: id,
        studentIds: [ayesha],
      }),
    ])
    expect(
      await prisma.certificate.count({
        where: { studentId: ayesha, status: "VALID" },
      }),
    ).toBe(1)
  })
})
