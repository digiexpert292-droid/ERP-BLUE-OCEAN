import { describe, expect, it } from "vitest"
import {
  brandFileUrl,
  brandKeyFrom,
  buildKey,
  contentTypeFor,
  fileError,
  LOGO_MAX_BYTES,
  logoError,
  MAX_FILE_BYTES,
  parseKey,
  r2Config,
  safeName,
} from "./rules"

const full = {
  R2_ACCOUNT_ID: "acc",
  R2_ACCESS_KEY_ID: "id",
  R2_SECRET_ACCESS_KEY: "secret",
  R2_BUCKET: "files",
}

describe("storage rules", () => {
  it("accepts documents and images up to 4 MB", () => {
    expect(fileError({ name: "Notes.PDF", size: 1000 })).toBeNull()
    expect(fileError({ name: "slides.pptx", size: MAX_FILE_BYTES })).toBeNull()
    expect(fileError({ name: "big.pdf", size: MAX_FILE_BYTES + 1 })).toBe(
      "Files can be up to 4 MB. Share videos and bigger files as a link.",
    )
    expect(fileError({ name: "empty.txt", size: 0 })).toBe("The file is empty.")
  })

  it("refuses video files: videos are added as a link", () => {
    for (const name of ["clip.mp4", "clip.mov", "clip.mkv"])
      expect(fileError({ name, size: 10 })).toMatch(/not accepted/)
  })

  it("refuses programs and anything a browser could run as a page", () => {
    for (const name of ["setup.exe", "page.html", "logo.svg", "noextension"])
      expect(fileError({ name, size: 10 })).toMatch(/not accepted/)
  })

  it("serves the type from the extension, never the browser's claim", () => {
    expect(contentTypeFor("a.docx")).toContain("wordprocessingml")
    expect(contentTypeFor("photo.JPG")).toBe("image/jpeg")
    expect(contentTypeFor("x.js")).toBeNull()
  })

  it("makes safe names", () => {
    expect(safeName("Unit 3 — Brief (final).docx")).toBe(
      "Unit-3-Brief-final.docx",
    )
    expect(safeName("../../etc/passwd")).toBe("passwd")
    expect(safeName("C:\\Users\\me\\Report.PDF")).toBe("Report.pdf")
    expect(safeName("....pdf")).toBe("file.pdf")
  })

  it("builds keys that read back, and refuses keys it did not make", () => {
    const key = buildKey({
      tenantId: "blue-ocean",
      area: "submission",
      id: "abc123def456",
      name: "My work.pdf",
    })
    expect(key).toBe("tenant/blue-ocean/submission/abc123def456-My-work.pdf")
    expect(parseKey(key)).toEqual({
      key,
      tenantId: "blue-ocean",
      area: "submission",
      id: "abc123def456",
      name: "My-work.pdf",
    })
    expect(parseKey("tenant/blue-ocean/secrets/abc123def456-a.pdf")).toBeNull()
    expect(parseKey("tenant/blue-ocean/lesson/abc123def456-..pdf")).toBeNull()
    expect(
      parseKey("tenant/blue-ocean/lesson/../../x/abc123def456-a.pdf"),
    ).toBeNull()
    expect(parseKey("/etc/passwd")).toBeNull()
  })

  it("uses R2 only when all four keys are set", () => {
    expect(r2Config(full)).toEqual({
      accountId: "acc",
      accessKeyId: "id",
      secretAccessKey: "secret",
      bucket: "files",
    })
    expect(r2Config({})).toBeNull()
  })

  it("refuses half an R2 setup and local disk on Vercel", () => {
    expect(() => r2Config({ ...full, R2_BUCKET: " " })).toThrow(
      "File storage: set R2_BUCKET too, or none.",
    )
    expect(() => r2Config({ VERCEL: "1" })).toThrow(/set the R2_\* keys/)
    expect(r2Config({ ...full, VERCEL: "1" })).not.toBeNull()
  })
})

describe("logo files", () => {
  it("takes small PNG, JPG and WebP images only", () => {
    expect(logoError({ name: "logo.png", size: 2000 })).toBeNull()
    expect(logoError({ name: "logo.WEBP", size: 2000 })).toBeNull()
    expect(logoError({ name: "logo.svg", size: 2000 })).toMatch(/PNG, JPG/)
    expect(logoError({ name: "logo.pdf", size: 2000 })).toMatch(/PNG, JPG/)
    expect(logoError({ name: "logo.png", size: 0 })).toMatch(/empty/)
    expect(logoError({ name: "logo.png", size: LOGO_MAX_BYTES + 1 })).toMatch(
      /1 MB/,
    )
  })

  it("reads the key back only from a brand file address", () => {
    const key = buildKey({
      tenantId: "t1",
      area: "brand",
      id: "abcdef1234",
      name: "logo.png",
    })
    expect(brandKeyFrom(brandFileUrl(key))).toBe(key)
    expect(brandKeyFrom("/logo.png")).toBeNull()
    const other = buildKey({
      tenantId: "t1",
      area: "media",
      id: "abcdef1234",
      name: "logo.png",
    })
    expect(brandKeyFrom(brandFileUrl(other))).toBeNull()
  })
})
