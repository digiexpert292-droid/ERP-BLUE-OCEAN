import "server-only"
import { randomUUID } from "node:crypto"
import type { Context } from "@/server/context/context"
import type { StorageDriver } from "./driver"
import { localDriver } from "./local"
import { r2Driver } from "./r2"
import {
  buildKey,
  contentTypeFor,
  fileError,
  parseKey,
  r2Config,
  type FileArea,
  type ParsedKey,
} from "./rules"

// The one way files are stored and read. Modules upload through
// `uploadFile` and keep only the returned key; readers go through
// `GET /api/files/<key>`, which asks the area's owner check first.

let current: StorageDriver | null = null

/** R2 when all four R2 keys are set, local disk otherwise. */
export function storageDriver(): StorageDriver {
  if (!current) {
    const config = r2Config(process.env)
    current = config ? r2Driver(config) : localDriver()
  }
  return current
}

/** Tests swap the driver (e.g. a temporary folder); null goes back to the default. */
export function setStorageDriver(driver: StorageDriver | null) {
  current = driver
}

export class FileRefused extends Error {}

export type StoredFile = {
  key: string
  name: string
  size: number
  type: string
}

/**
 * Stores a file for the signed-in member and returns its key. The calling
 * module checks the member may attach files to the record first.
 */
export async function uploadFile(
  ctx: Context,
  input: { area: FileArea; file: File },
): Promise<StoredFile> {
  if (!ctx.viewer) throw new FileRefused("Sign in to upload files.")
  const { file } = input
  const error = fileError(file)
  if (error) throw new FileRefused(error)
  const type = contentTypeFor(file.name)!
  const key = buildKey({
    tenantId: ctx.tenantId,
    area: input.area,
    id: randomUUID().replaceAll("-", ""),
    name: file.name,
  })
  const bytes = new Uint8Array(await file.arrayBuffer())
  await storageDriver().put(key, bytes, type)
  return { key, name: file.name, size: bytes.byteLength, type }
}

export async function deleteFile(key: string): Promise<void> {
  if (!parseKey(key)) return
  await storageDriver().delete(key)
}

/** Decides whether the viewer may read one file of an area. */
export type FileOwnerCheck = (ctx: Context, file: ParsedKey) => Promise<boolean>

export type FileOwners = Partial<Record<FileArea, FileOwnerCheck>>

/**
 * The file's bytes and type when the viewer may read it, otherwise null —
 * the same answer whether the file is missing, belongs to another institute
 * or is not the viewer's, so nothing is given away.
 */
export async function readFileFor(
  ctx: Context,
  key: string,
  owners: FileOwners,
): Promise<{ bytes: Uint8Array; type: string; name: string } | null> {
  const parsed = parseKey(key)
  if (!parsed || parsed.tenantId !== ctx.tenantId || !ctx.viewer) return null
  const check = owners[parsed.area]
  if (!check || !(await check(ctx, parsed))) return null
  const bytes = await storageDriver().get(key)
  if (!bytes) return null
  return {
    bytes,
    type: contentTypeFor(parsed.name) ?? "application/octet-stream",
    name: parsed.name,
  }
}
