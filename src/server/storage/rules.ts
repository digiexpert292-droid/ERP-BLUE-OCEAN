// Rules for stored files: which files are accepted, how their keys are built
// and read back, and when the R2 driver is used. No I/O here.

/** Where in the app a file belongs; each area decides who may read its files. */
export type FileArea =
  "lesson" | "material" | "submission" | "media" | "staff-document" | "brand"

export const fileAreas: readonly FileArea[] = [
  "lesson",
  "material",
  "submission",
  "media",
  "staff-document",
  "brand",
]

/**
 * Uploads stay small: Vercel takes at most 4.5 MB per request, and R2's free
 * 10 GB fills fast with videos. Videos and bigger files go in as a link
 * (YouTube, Vimeo, Drive) instead.
 */
export const MAX_FILE_BYTES = 4 * 1024 * 1024

/**
 * Accepted extensions and the type each file is served as. The type comes
 * from this list, never from the browser, and nothing that a browser could
 * run as a page (HTML, SVG) is accepted.
 */
export const fileTypes: Record<string, string> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  zip: "application/zip",
  txt: "text/plain; charset=utf-8",
  csv: "text/csv; charset=utf-8",
}

export const acceptedExtensions = Object.keys(fileTypes)

/** The last part of a path, so a name like "../x.pdf" keeps only "x.pdf". */
function baseName(name: string): string {
  return name.split(/[\\/]/).pop() ?? ""
}

function extensionOf(name: string): string {
  const base = baseName(name)
  const dot = base.lastIndexOf(".")
  return dot < 0 ? "" : base.slice(dot + 1).toLowerCase()
}

/** The served content type for a file name, or null when it is not accepted. */
export function contentTypeFor(name: string): string | null {
  return fileTypes[extensionOf(name)] ?? null
}

/** Why a file cannot be stored, or null when it can. */
export function fileError(file: { name: string; size: number }): string | null {
  if (file.size <= 0) return "The file is empty."
  if (file.size > MAX_FILE_BYTES)
    return "Files can be up to 4 MB. Share videos and bigger files as a link."
  if (!contentTypeFor(file.name))
    return `This file type is not accepted. Use ${acceptedExtensions
      .map((e) => e.toUpperCase())
      .join(", ")}.`
  return null
}

export const LOGO_MAX_BYTES = 1024 * 1024
const logoExtensions = ["png", "jpg", "jpeg", "webp"]

/** Why an image cannot be the institute logo, or null when it can. */
export function logoError(file: { name: string; size: number }): string | null {
  if (!logoExtensions.includes(extensionOf(file.name)))
    return "Use a PNG, JPG or WebP image."
  if (file.size <= 0) return "The file is empty."
  if (file.size > LOGO_MAX_BYTES) return "The logo can be up to 1 MB."
  return null
}

/** The public address a brand file (the logo) is served at. */
export const brandFileUrl = (key: string) => `/api/brand/${key}`

/** The key behind a brand file address, or null for any other address. */
export function brandKeyFrom(url: string): string | null {
  if (!url.startsWith("/api/brand/")) return null
  const parsed = parseKey(url.slice("/api/brand/".length))
  return parsed?.area === "brand" ? parsed.key : null
}

/** A file name safe to put in a key: letters, digits, dots, dashes, underscores. */
export function safeName(name: string): string {
  const file = baseName(name)
  const ext = extensionOf(file)
  const base = (ext ? file.slice(0, -(ext.length + 1)) : file)
    .normalize("NFKD")
    .replace(/[^\w.-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "")
    .slice(0, 80)
  return `${base || "file"}${ext ? `.${ext}` : ""}`
}

const KEY_PATTERN =
  /^tenant\/([a-z0-9_-]{1,30})\/([a-z-]+)\/([a-z0-9]{8,40})-([\w.-]{1,120})$/i

export type ParsedKey = {
  /** The whole key, as stored. */
  key: string
  tenantId: string
  area: FileArea
  id: string
  name: string
}

/** `tenant/<tenantId>/<area>/<id>-<safe name>`. */
export function buildKey(input: {
  tenantId: string
  area: FileArea
  id: string
  name: string
}): string {
  const key = `tenant/${input.tenantId}/${input.area}/${input.id}-${safeName(input.name)}`
  if (!parseKey(key)) throw new Error("Could not build a file key.")
  return key
}

/** Reads a key back, or null when it is not one this app made. */
export function parseKey(key: string): ParsedKey | null {
  const m = KEY_PATTERN.exec(key)
  if (!m) return null
  const area = m[2] as FileArea
  if (!fileAreas.includes(area)) return null
  if (m[4].startsWith(".") || m[4].includes("..")) return null
  return { key, tenantId: m[1], area, id: m[3], name: m[4] }
}

export type R2Config = {
  accountId: string
  accessKeyId: string
  secretAccessKey: string
  bucket: string
}

const r2Keys = {
  accountId: "R2_ACCOUNT_ID",
  accessKeyId: "R2_ACCESS_KEY_ID",
  secretAccessKey: "R2_SECRET_ACCESS_KEY",
  bucket: "R2_BUCKET",
} as const

/**
 * The R2 settings when all four keys are set; null when none are (local
 * disk, for development). Refuses half a setup, and refuses local disk on
 * Vercel, where files written to disk are lost: uploads must never seem to
 * work and then disappear.
 */
export function r2Config(
  env: Record<string, string | undefined>,
): R2Config | null {
  const config = Object.fromEntries(
    Object.entries(r2Keys).map(([field, name]) => [
      field,
      env[name]?.trim() ?? "",
    ]),
  ) as R2Config
  const missing = Object.entries(r2Keys)
    .filter(([field]) => !config[field as keyof R2Config])
    .map(([, name]) => name)
  if (!missing.length) return config
  if (missing.length < 4)
    throw new Error(`File storage: set ${missing.join(", ")} too, or none.`)
  if (env.VERCEL)
    throw new Error(
      "File storage: set the R2_* keys in Vercel; files can't be kept on its disk.",
    )
  return null
}
