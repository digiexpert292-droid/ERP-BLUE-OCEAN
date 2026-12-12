import { getContext } from "@/server/context/context"
import { fileOwners } from "@/server/storage/owners"
import { readFileFor } from "@/server/storage/storage"

// Serves stored files to members allowed to read them. Every refusal is a
// plain 404 so the route never shows whether a file exists.
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ key: string[] }> },
) {
  const { key } = await params
  const ctx = await getContext()
  const file = await readFileFor(ctx, key.join("/"), fileOwners)
  if (!file) return new Response("Not found", { status: 404 })

  return new Response(Buffer.from(file.bytes), {
    headers: {
      "Content-Type": file.type,
      "Content-Length": String(file.bytes.byteLength),
      "Content-Disposition": `inline; filename="${file.name}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  })
}
