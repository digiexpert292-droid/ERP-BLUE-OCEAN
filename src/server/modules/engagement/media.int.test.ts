import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest"
import { prisma } from "@/server/db/prisma"
import { localDriver } from "@/server/storage/local"
import { fileOwners } from "@/server/storage/owners"
import { readFileFor, setStorageDriver } from "@/server/storage/storage"
import { lmsWorld, signInStudent, type LmsWorld } from "@/test/lms-fixture"
import {
  deleteFolderFor,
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
})
