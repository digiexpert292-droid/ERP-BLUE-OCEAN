import "server-only"
import { mkdir, readFile, rm, writeFile } from "node:fs/promises"
import path from "node:path"
import type { StorageDriver } from "./driver"

// Development storage: files on this machine under `.uploads/` (or
// UPLOADS_DIR), laid out by key. Not used once the R2 keys are set.

export function localDriver(
  root = process.env.UPLOADS_DIR ||
    // Not traced into the build: the folder only exists at runtime.
    path.join(/* turbopackIgnore: true */ process.cwd(), ".uploads"),
): StorageDriver {
  const base = path.resolve(root)
  const fileFor = (key: string) => {
    const file = path.resolve(base, ...key.split("/"))
    // parseKey already refuses "..", this keeps every path inside the root.
    if (!file.startsWith(base + path.sep))
      throw new Error("File key outside storage.")
    return file
  }

  return {
    name: "local",
    async put(key, bytes) {
      const file = fileFor(key)
      await mkdir(path.dirname(file), { recursive: true })
      await writeFile(file, bytes)
    },
    async get(key) {
      try {
        return new Uint8Array(await readFile(fileFor(key)))
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === "ENOENT") return null
        throw e
      }
    },
    async delete(key) {
      await rm(fileFor(key), { force: true })
    },
  }
}
