import "server-only"

/** Where file bytes live. Keys are checked by `parseKey` before any call. */
export type StorageDriver = {
  name: "local" | "r2"
  put(key: string, bytes: Uint8Array, contentType: string): Promise<void>
  /** The file's bytes, or null when there is no such file. */
  get(key: string): Promise<Uint8Array | null>
  delete(key: string): Promise<void>
}
