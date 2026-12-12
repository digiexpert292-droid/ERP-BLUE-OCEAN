import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest"
import { SEED_ACCOUNTS, seed } from "../../../prisma/seed/seed"
import { buildContext, type Context } from "@/server/context/context"
import { prisma } from "@/server/db/prisma"
import { resetDb } from "@/test/db-reset"
import { localDriver } from "./local"
import { MAX_FILE_BYTES } from "./rules"
import {
  deleteFile,
  FileRefused,
  readFileFor,
  setStorageDriver,
  storageDriver,
  uploadFile,
  type FileOwners,
} from "./storage"

const allowAll: FileOwners = { submission: async () => true }

describe("file storage", () => {
  let root: string
  let admin: Context

  beforeAll(async () => {
    root = await mkdtemp(path.join(tmpdir(), "boc-uploads-"))
    setStorageDriver(localDriver(root))
  })

  afterAll(async () => {
    setStorageDriver(null)
    await rm(root, { recursive: true, force: true })
  })

  beforeEach(async () => {
    await resetDb()
    await seed(prisma, "Seed@12345")
    admin = await buildContext({ authUserId: SEED_ACCOUNTS.superAdmin.id })
  })

  const pdf = (bytes: Uint8Array<ArrayBuffer>, name = "Brief.pdf") =>
    new File([bytes], name, { type: "application/pdf" })

  it("stores a file under the institute and reads it back byte for byte", async () => {
    const bytes = new Uint8Array([37, 80, 68, 70, 0, 255, 1, 2])
    const stored = await uploadFile(admin, {
      area: "submission",
      file: pdf(bytes, "Unit 1 brief.pdf"),
    })
    expect(stored.key).toMatch(
      new RegExp(
        `^tenant/${admin.tenantId}/submission/[a-z0-9]{32}-Unit-1-brief\\.pdf$`,
      ),
    )
    expect(stored).toMatchObject({ size: 8, type: "application/pdf" })

    const read = await readFileFor(admin, stored.key, allowAll)
    expect(read?.type).toBe("application/pdf")
    expect(Array.from(read!.bytes)).toEqual(Array.from(bytes))

    await deleteFile(stored.key)
    expect(await storageDriver().get(stored.key)).toBeNull()
    expect(await readFileFor(admin, stored.key, allowAll)).toBeNull()
  })

  it("refuses files over 4 MB, programs and signed-out uploads", async () => {
    await expect(
      uploadFile(admin, {
        area: "submission",
        file: pdf(new Uint8Array(MAX_FILE_BYTES + 1)),
      }),
    ).rejects.toThrow(
      new FileRefused(
        "Files can be up to 4 MB. Share videos and bigger files as a link.",
      ),
    )
    await expect(
      uploadFile(admin, {
        area: "submission",
        file: new File([new Uint8Array([77, 90])], "setup.exe"),
      }),
    ).rejects.toThrow(/not accepted/)

    const guest = await buildContext({ authUserId: null })
    await expect(
      uploadFile(guest, { area: "submission", file: pdf(new Uint8Array([1])) }),
    ).rejects.toThrow("Sign in to upload files.")
  })

  it("serves nothing for another institute's key, an unchecked area or a refused reader", async () => {
    const stored = await uploadFile(admin, {
      area: "submission",
      file: pdf(new Uint8Array([1, 2, 3])),
    })

    const otherTenant = stored.key.replace(
      `tenant/${admin.tenantId}/`,
      "tenant/other-school/",
    )
    expect(await readFileFor(admin, otherTenant, allowAll)).toBeNull()
    expect(await readFileFor(admin, stored.key, {})).toBeNull()
    expect(
      await readFileFor(admin, stored.key, { submission: async () => false }),
    ).toBeNull()

    const guest = await buildContext({ authUserId: null })
    expect(await readFileFor(guest, stored.key, allowAll)).toBeNull()
  })
})
