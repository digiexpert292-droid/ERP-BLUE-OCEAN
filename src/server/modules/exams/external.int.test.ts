import { beforeEach, describe, expect, it } from "vitest"
import { buildContext } from "@/server/context/context"
import { makeMember } from "@/test/factories"
import { lmsWorld, signInStudent, type LmsWorld } from "@/test/lms-fixture"
import { listExternal, saveExternalFor, setExternalStatusFor } from "./external"

describe("external exams", () => {
  let world: LmsWorld
  beforeEach(async () => {
    world = await lmsWorld()
  })

  const base = {
    body: "IELTS",
    exam: "IELTS Academic",
    centre: "British Council, Lahore",
    fee: 75000,
    currency: "PKR",
  }

  it("saves a walk-in candidate without a student", async () => {
    const r = await saveExternalFor(world.admin, {
      ...base,
      candidateName: "Hina Aslam",
    })
    expect(r).toMatchObject({ ok: true })
    const [row] = await listExternal(world.admin)
    expect(row).toMatchObject({
      candidate: "Hina Aslam",
      studentId: undefined,
      status: "Registered",
    })
  })

  it("refuses both a student and a walk-in name, and unknown exams", async () => {
    const { id } = await signInStudent(world, 1)
    expect(
      await saveExternalFor(world.admin, {
        ...base,
        studentId: id,
        candidateName: "Hina Aslam",
      }),
    ).toMatchObject({ ok: false })
    expect(
      await saveExternalFor(world.admin, {
        ...base,
        studentId: id,
        exam: "PMP",
      }),
    ).toMatchObject({ ok: false })
  })

  it("needs a result for 'Result received' and locks cancelled rows", async () => {
    const r = await saveExternalFor(world.admin, {
      ...base,
      candidateName: "Hina Aslam",
    })
    const id = r.ok ? r.data.id : ""
    expect(
      await setExternalStatusFor(world.admin, {
        id,
        status: "Result received",
      }),
    ).toMatchObject({ ok: false })
    await setExternalStatusFor(world.admin, { id, status: "Cancelled" })
    expect(
      await setExternalStatusFor(world.admin, { id, status: "Booked" }),
    ).toMatchObject({ ok: false })
  })

  it("lets the front desk read but not save", async () => {
    const desk = await buildContext({
      authUserId: await makeMember("front_desk"),
    })
    expect(await listExternal(desk)).toEqual([])
    expect(
      await saveExternalFor(desk, { ...base, candidateName: "Hina Aslam" }),
    ).toMatchObject({ ok: false })
  })
})
