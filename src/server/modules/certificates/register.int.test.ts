import { beforeEach, describe, expect, it } from "vitest"
import { lmsWorld, signInStudent, type LmsWorld } from "@/test/lms-fixture"
import { issueCertificatesFor } from "./issue"
import {
  cancelCertificateFor,
  certificateDetail,
  myCertificates,
  reissueCertificateFor,
  verifyCertificate,
} from "./register"
import { saveTemplateFor } from "./templates"

describe("certificate register and verify", () => {
  let world: LmsWorld
  let number: string
  let ayesha: Awaited<ReturnType<typeof signInStudent>>
  let bilal: Awaited<ReturnType<typeof signInStudent>>

  beforeEach(async () => {
    world = await lmsWorld()
    ayesha = await signInStudent(world, 1)
    bilal = await signInStudent(world, 2)
    const t = await saveTemplateFor(world.admin, {
      name: "Completion",
      heading: "Certificate of Completion",
      body: "{{student_name}} completed {{course}}.",
      accent: "navy",
      signatories: [{ name: "Ali Raza", role: "Principal" }],
      showQr: true,
      needResults: false,
      needAttendance: false,
      needFees: false,
      active: true,
    })
    if (!t.ok) throw new Error(t.error)
    const r = await issueCertificatesFor(world.admin, {
      templateId: t.data.id,
      studentIds: [ayesha.id, bilal.id],
    })
    if (!r.ok) throw new Error(r.error)
    number = r.data.issued.find((x) => x.studentId === ayesha.id)!.number
  })

  it("needs a reason to cancel, and cancels only once", async () => {
    expect(
      await cancelCertificateFor(world.admin, { number, reason: "" }),
    ).toMatchObject({ ok: false })
    expect(
      await cancelCertificateFor(world.admin, {
        number,
        reason: "Issued in error",
      }),
    ).toMatchObject({ ok: true })
    expect(
      await cancelCertificateFor(world.admin, {
        number,
        reason: "Issued in error",
      }),
    ).toMatchObject({ ok: false })
    expect(await verifyCertificate(world.admin, number)).toMatchObject({
      status: "Cancelled",
    })
  })

  it("re-issues under a new number and points the old one to it", async () => {
    const r = await reissueCertificateFor(world.admin, {
      number,
      reason: "Name spelling corrected",
    })
    if (!r.ok) throw new Error(r.error)
    expect(r.data.number).not.toBe(number)
    expect(await verifyCertificate(world.admin, number)).toMatchObject({
      status: "Replaced",
      replacedBy: r.data.number,
    })
    expect(await verifyCertificate(world.admin, r.data.number)).toMatchObject({
      status: "Valid",
    })
  })

  it("verifies case-insensitively and returns null for unknown numbers", async () => {
    expect(
      await verifyCertificate(world.admin, number.toLowerCase()),
    ).toMatchObject({ number, studentName: "Student 1" })
    expect(await verifyCertificate(world.admin, "NOPE-00-0000")).toBeNull()
  })

  it("keeps a student to their own certificates", async () => {
    const mine = await myCertificates(ayesha.ctx)
    expect(mine.map((m) => m.studentId)).toEqual([ayesha.id])
    expect(mine[0]!.certificates.map((c) => c.number)).toEqual([number])
    const other = (await myCertificates(bilal.ctx))[0]!.certificates[0]!
    await expect(certificateDetail(ayesha.ctx, other.number)).rejects.toThrow()
  })
})
