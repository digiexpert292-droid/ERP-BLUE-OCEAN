import { contentTypeFor, parseKey } from "@/server/storage/rules"
import { storageDriver } from "@/server/storage/storage"

// The institute logo, for everyone: it shows on the sign-in page, the
// certificate check and printed documents before anyone signs in. Only files
// of the "brand" area are served here; every other key is a plain 404.
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ key: string[] }> },
) {
  const { key } = await params
  const parsed = parseKey(key.join("/"))
  if (parsed?.area !== "brand")
    return new Response("Not found", { status: 404 })
  const bytes = await storageDriver().get(parsed.key)
  if (!bytes) return new Response("Not found", { status: 404 })

  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": contentTypeFor(parsed.name) ?? "application/octet-stream",
      "Content-Length": String(bytes.byteLength),
      // Each upload gets a new key, so a key's bytes never change.
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  })
}
