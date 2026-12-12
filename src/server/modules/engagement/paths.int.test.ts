import { beforeEach, describe, expect, it } from "vitest"
import { prisma } from "@/server/db/prisma"
import {
  lmsWorld,
  signInStudent,
  signInTrainer,
  type LmsWorld,
} from "@/test/lms-fixture"
import { listPaths, myPaths, savePathsFor } from "./paths"

describe("learning paths", () => {
  let world: LmsWorld
  beforeEach(async () => {
    world = await lmsWorld()
  })

  const path = (courses: { courseId: string; required: boolean }[]) => ({
    title: "Computing to business",
    description: "",
    certificate: "Pathway certificate",
    courses,
  })

  it("refuses short paths, repeats and paths with nothing required", async () => {
    const c = world.computing
    const b = world.business
    for (const courses of [
      [{ courseId: c, required: true }],
      [
        { courseId: c, required: true },
        { courseId: c, required: true },
      ],
      [
        { courseId: c, required: false },
        { courseId: b, required: false },
      ],
    ])
      expect(
        await savePathsFor(world.admin, { paths: [path(courses)] }),
      ).toMatchObject({ ok: false })
  })

  it("deletes paths left out of a save, and refuses trainers", async () => {
    const two = [
      { courseId: world.computing, required: true },
      { courseId: world.business, required: false },
    ]
    await savePathsFor(world.admin, { paths: [path(two)] })
    expect(await listPaths(world.admin)).toHaveLength(1)
    await savePathsFor(world.admin, { paths: [] })
    expect(await listPaths(world.admin)).toHaveLength(0)
    const trainer = await signInTrainer(world)
    expect(await savePathsFor(trainer, { paths: [path(two)] })).toMatchObject({
      ok: false,
    })
  })

  it("counts only completed courses as done", async () => {
    const s = await signInStudent(world, 1)
    await savePathsFor(world.admin, {
      paths: [
        path([
          { courseId: world.computing, required: true },
          { courseId: world.business, required: true },
        ]),
      ],
    })
    let [p] = await myPaths(s.ctx)
    expect(p!.progress.done).toBe(0)
    expect(p!.current).toEqual([world.computing])
    await prisma.enrolment.updateMany({
      where: { studentId: s.id },
      data: { status: "COMPLETED" },
    })
    ;[p] = await myPaths(s.ctx)
    expect(p!.progress).toMatchObject({ done: 1, requiredDone: 1 })
  })
})
