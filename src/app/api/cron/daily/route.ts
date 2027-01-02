import { sweepAll } from "@/server/jobs/sweep"

// Called once a day by Vercel (vercel.json). It only starts work that is due
// and not done yet, so an extra call does no harm; with CRON_SECRET set,
// Vercel sends it and everyone else is refused.
export const maxDuration = 300

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`)
    return new Response("Not allowed", { status: 401 })
  const { failed } = await sweepAll()
  return Response.json({ ok: failed === 0 }, { status: failed ? 500 : 200 })
}
