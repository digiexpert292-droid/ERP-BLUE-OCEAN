import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest"
import type { Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { localDriver } from "@/server/storage/local"
import { fileOwners } from "@/server/storage/owners"
import { readFileFor, setStorageDriver } from "@/server/storage/storage"
import {
  lmsWorld,
  signInStudent,
  signInTrainer,
  type LmsWorld,
} from "@/test/lms-fixture"
import {
  contentCourses,
  contentFor,
  deleteLessonFor,
  deleteMaterialFor,
  moveLessonFor,
  saveLessonFor,
  saveLessonRuleFor,
  setLessonPublishedFor,
  uploadLessonFileFor,
  uploadMaterialFor,
} from "./content"

describe("course content", () => {
  let root: string
  let world: LmsWorld
  let admin: Context
  let computing: string
  let business: string
  let batchId: string
  let otherBatchId: string

  beforeAll(async () => {
    root = await mkdtemp(path.join(tmpdir(), "boc-content-"))
    setStorageDriver(localDriver(root))
  })

  afterAll(async () => {
    setStorageDriver(null)
    await rm(root, { recursive: true, force: true })
  })

  const trainer = () => signInTrainer(world)
  const student = (n: number, onBatch: string) =>
    signInStudent(world, n, onBatch)

  async function lesson(
    ctx: Context,
    patch: Record<string, unknown> = {},
  ): Promise<string> {
    const r = await saveLessonFor(ctx, {
      courseId: computing,
      module: "Unit 1 Programming",
      title: "Variables",
      type: "Video",
      url: "https://video.example.com/1",
      ...patch,
    })
    if (!r.ok) throw new Error(r.error)
    return r.data.id
  }

  const pdf = () =>
    new File([new Uint8Array([37, 80, 68, 70])], "Notes.pdf", {
      type: "application/pdf",
    })

  beforeEach(async () => {
    world = await lmsWorld()
    ;({ admin, computing, business, batchId, otherBatchId } = world)
  })

  it("lets a trainer edit only the courses they teach, and only with the switch on", async () => {
    const usman = await trainer()
    expect((await contentCourses(usman)).map((c) => c.id)).toEqual([computing])
    await lesson(usman)
    const other = await saveLessonFor(usman, {
      courseId: business,
      module: "Unit 1 Programming",
      title: "Not mine",
      type: "Reading",
      body: "Text",
    })
    expect(other).toMatchObject({ ok: false })

    await prisma.userSwitch.deleteMany({
      where: { userId: usman.viewer!.membershipId, key: "lessons.manage" },
    })
    await prisma.userSwitch.create({
      data: {
        tenantId: admin.tenantId,
        userId: usman.viewer!.membershipId,
        key: "lessons.manage",
        enabled: false,
      },
    })
    expect(
      await saveLessonFor(usman, {
        courseId: computing,
        module: "Unit 1 Programming",
        title: "Switched off",
        type: "Reading",
        body: "Text",
      }),
    ).toMatchObject({ ok: false })
  })

  it("checks each lesson type's fields and the module", async () => {
    const base = { courseId: computing, module: "Unit 1 Programming" }
    expect(
      await saveLessonFor(admin, {
        ...base,
        title: "Intro",
        type: "Video",
        url: "ftp://x",
      }),
    ).toMatchObject({ ok: false, fieldErrors: { url: expect.any(Array) } })
    expect(
      await saveLessonFor(admin, { ...base, title: "Intro", type: "Reading" }),
    ).toMatchObject({ ok: false, error: "Write the reading text." })
    expect(
      await saveLessonFor(admin, { ...base, title: "Intro", type: "File" }),
    ).toMatchObject({ ok: false, error: "Upload the lesson's file." })
    expect(
      await saveLessonFor(admin, { ...base, title: "Intro", type: "Package" }),
    ).toMatchObject({ ok: false, error: expect.stringMatching(/later/) })
    expect(
      await saveLessonFor(admin, {
        ...base,
        module: "Unit 9 Unknown",
        title: "Intro",
        type: "Reading",
        body: "x",
      }),
    ).toMatchObject({ ok: false, error: "Pick one of the course's modules." })
  })

  it("adds lessons at the end of their module and moves them up and down", async () => {
    const a = await lesson(admin, { title: "First" })
    const b = await lesson(admin, { title: "Second" })
    const c = await lesson(admin, { title: "Third" })
    const titles = async () =>
      (await contentFor(admin, await contentCourses(admin))).lessons
        .filter((l) => l.module === "Unit 1 Programming")
        .map((l) => l.title)

    expect(await titles()).toEqual(["First", "Second", "Third"])
    await moveLessonFor(admin, { id: c, direction: "up" })
    expect(await titles()).toEqual(["First", "Third", "Second"])
    expect(await moveLessonFor(admin, { id: a, direction: "up" })).toEqual({
      ok: true,
      data: { moved: false },
    })

    // Moving a lesson to another module renumbers both.
    await saveLessonFor(admin, {
      id: b,
      courseId: computing,
      module: "Unit 2 Networking",
      title: "Second",
      type: "Video",
      url: "https://video.example.com/2",
    })
    expect(await titles()).toEqual(["First", "Third"])
    const positions = await prisma.lesson.findMany({
      orderBy: [{ module: "asc" }, { position: "asc" }],
      select: { title: true, position: true },
    })
    expect(positions).toEqual([
      { title: "First", position: 1 },
      { title: "Third", position: 2 },
      { title: "Second", position: 1 },
    ])
  })

  it("saves release rules and prerequisites, refusing a loop", async () => {
    const a = await lesson(admin, { title: "First" })
    const b = await lesson(admin, { title: "Second" })
    const rule = {
      release: "On date",
      releaseDate: "2090-10-01",
      minutes: 20,
      completeWhen: "Time spent",
    }
    expect(
      await saveLessonRuleFor(admin, {
        ...rule,
        lessonId: b,
        prerequisiteIds: [a],
      }),
    ).toMatchObject({ ok: true })
    expect(
      await saveLessonRuleFor(admin, {
        ...rule,
        lessonId: a,
        prerequisiteIds: [b],
      }),
    ).toMatchObject({ ok: false, error: expect.stringMatching(/loop/) })
    expect(
      await saveLessonRuleFor(admin, {
        ...rule,
        lessonId: a,
        completeWhen: "Time spent",
        minutes: null,
      }),
    ).toMatchObject({ ok: false })

    const { lessons } = await contentFor(admin, await contentCourses(admin))
    expect(lessons.find((l) => l.id === b)).toMatchObject({
      release: { kind: "On date", date: "2090-10-01" },
      prerequisiteIds: [a],
      minutes: 20,
      completeWhen: "Time spent",
    })
  })

  it("serves a lesson file to students on the course only once it is published", async () => {
    const ayesha = await student(1, batchId)
    const bilal = await student(2, otherBatchId)
    const up = await uploadLessonFileFor(admin, {
      courseId: computing,
      file: pdf(),
    })
    if (!up.ok) throw new Error(up.error)
    const id = await lesson(admin, {
      title: "Handout",
      type: "File",
      fileKey: up.data.key,
    })
    const read = (ctx: Context) => readFileFor(ctx, up.data.key, fileOwners)

    expect(await read(admin)).not.toBeNull()
    expect(await read(ayesha.ctx)).toBeNull()
    await setLessonPublishedFor(admin, { id, published: true })
    expect(await read(ayesha.ctx)).not.toBeNull()
    expect(await read(bilal.ctx)).toBeNull()
  })

  it("keeps a resource library per course", async () => {
    const ayesha = await student(1, batchId)
    const bilal = await student(2, otherBatchId)
    const up = await uploadMaterialFor(admin, {
      courseId: computing,
      kind: "Handbook",
      file: pdf(),
    })
    expect(up).toMatchObject({ ok: true, data: { title: "Notes.pdf" } })
    const { materials } = await contentFor(admin, await contentCourses(admin))
    expect(materials).toMatchObject([
      { title: "Notes.pdf", kind: "Handbook", size: "1 KB" },
    ])
    const key = materials[0]!.fileKey
    expect(await readFileFor(ayesha.ctx, key, fileOwners)).not.toBeNull()
    expect(await readFileFor(bilal.ctx, key, fileOwners)).toBeNull()
    expect(
      await uploadMaterialFor(ayesha.ctx, {
        courseId: computing,
        kind: "Other",
        file: pdf(),
      }),
    ).toMatchObject({ ok: false })

    await deleteMaterialFor(admin, { id: materials[0]!.id })
    expect(await prisma.material.count()).toBe(0)
    expect(await readFileFor(admin, key, fileOwners)).toBeNull()
  })

  it("refuses to delete a lesson students have started", async () => {
    const ayesha = await student(1, batchId)
    const started = await lesson(admin, { title: "Started" })
    const fresh = await lesson(admin, { title: "Fresh" })
    await prisma.lessonProgress.create({
      data: {
        tenantId: admin.tenantId,
        lessonId: started,
        studentId: ayesha.id,
      },
    })
    expect(await deleteLessonFor(admin, { id: started })).toMatchObject({
      ok: false,
      error: "Students have started this lesson. Unpublish it instead.",
    })
    expect(await deleteLessonFor(admin, { id: fresh })).toMatchObject({
      ok: true,
    })
    expect(await prisma.lesson.count()).toBe(1)
  })
})
