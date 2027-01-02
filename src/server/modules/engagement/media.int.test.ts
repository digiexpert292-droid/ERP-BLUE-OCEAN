import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest"
import { prisma } from "@/server/db/prisma"
import { localDriver } from "@/server/storage/local"
import { fileOwners } from "@/server/storage/owners"
import { readFileFor, setStorageDriver } from "@/server/storage/storage"
import {
  deleteLessonFor,
  saveLessonFor,
  setLessonPublishedFor,
} from "@/server/modules/lms/content"
import {
  lmsWorld,
  signInStudent,
  signInTrainer,
  UNIT_1,
  type LmsWorld,
} from "@/test/lms-fixture"
import {
  deleteFolderFor,
  deleteMediaFor,
  mediaLibrary,
  saveFolderFor,
  uploadMediaFor,
} from "./media"

describe("media library", () => {
  let root: string
  let world: LmsWorld
  let folderId: string

  beforeAll(async () => {
    root = await mkdtemp(path.join(tmpdir(), "boc-media-"))
    setStorageDriver(localDriver(root))
  })
  afterAll(async () => {
    setStorageDriver(null)
    await rm(root, { recursive: true, force: true })
  })
  beforeEach(async () => {
    world = await lmsWorld()
    const f = await saveFolderFor(world.admin, { name: "Videos" })
    if (!f.ok) throw new Error(f.error)
    folderId = f.data.id
  })

  const file = (name: string) =>
    new File([new Uint8Array([1, 2, 3])], name, { type: "application/pdf" })

  it("stores the file and the row, and refuses other types", async () => {
    const r = await uploadMediaFor(world.admin, {
      folderId,
      tags: "Intro, week 1",
      file: file("guide.pdf"),
    })
    expect(r).toMatchObject({ ok: true, data: { title: "guide.pdf" } })
    const { items } = await mediaLibrary(world.admin)
    expect(items[0]).toMatchObject({ kind: "PDF", tags: ["intro", "week 1"] })
    expect(
      await readFileFor(world.admin, items[0]!.fileKey!, fileOwners),
    ).not.toBeNull()
    expect(
      await uploadMediaFor(world.admin, { folderId, file: file("notes.zip") }),
    ).toMatchObject({ ok: false })
    expect(await prisma.mediaItem.count()).toBe(1)
  })

  it("keeps students out of the library and its files", async () => {
    await uploadMediaFor(world.admin, { folderId, file: file("guide.pdf") })
    const key = (await prisma.mediaItem.findFirstOrThrow()).fileKey
    const s = await signInStudent(world, 1)
    await expect(mediaLibrary(s.ctx)).rejects.toThrow()
    expect(await readFileFor(s.ctx, key, fileOwners)).toBeNull()
  })

  it("refuses deleting a full folder and a third folder level", async () => {
    await uploadMediaFor(world.admin, { folderId, file: file("guide.pdf") })
    expect(await deleteFolderFor(world.admin, { id: folderId })).toMatchObject({
      ok: false,
    })
    const sub = await saveFolderFor(world.admin, {
      name: "Week 1",
      parentId: folderId,
    })
    expect(sub).toMatchObject({ ok: true })
    expect(
      await saveFolderFor(world.admin, {
        name: "Deeper",
        parentId: sub.ok ? sub.data.id : "",
      }),
    ).toMatchObject({ ok: false })
  })

  it("lets a lesson use a library file, which then stays", async () => {
    await uploadMediaFor(world.admin, { folderId, file: file("guide.pdf") })
    const item = await prisma.mediaItem.findFirstOrThrow()
    const lesson = await saveLessonFor(world.admin, {
      courseId: world.computing,
      module: UNIT_1,
      title: "Guide",
      type: "File",
      fileKey: item.fileKey,
      fileName: "guide.pdf",
    })
    if (!lesson.ok) throw new Error(lesson.error)
    const s = await signInStudent(world, 1)
    expect(await readFileFor(s.ctx, item.fileKey, fileOwners)).toBeNull()
    await setLessonPublishedFor(world.admin, {
      id: lesson.data.id,
      published: true,
    })
    expect(await readFileFor(s.ctx, item.fileKey, fileOwners)).not.toBeNull()
    expect((await mediaLibrary(world.admin)).items[0]!.usedIn).toHaveLength(1)
    expect(await deleteMediaFor(world.admin, { id: item.id })).toMatchObject({
      ok: false,
      error: expect.stringContaining("uses this file"),
    })
    // Deleting the lesson leaves the library's copy.
    expect(
      await deleteLessonFor(world.admin, { id: lesson.data.id }),
    ).toMatchObject({ ok: true })
    expect(
      await readFileFor(world.admin, item.fileKey, fileOwners),
    ).not.toBeNull()
    expect(await deleteMediaFor(world.admin, { id: item.id })).toMatchObject({
      ok: true,
    })
  })

  it("opens to a trainer only with the lessons switch", async () => {
    const off = await signInTrainer(world, { "lessons.manage": false })
    await expect(mediaLibrary(off)).rejects.toThrow()
  })
})
