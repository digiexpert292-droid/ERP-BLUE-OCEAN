import "server-only"
import { formatDate } from "@/lib/time"
import type { Context } from "@/server/context/context"
import { canDo, requirePermission } from "@/server/guards/guards"
import { currentStudent, taughtBatchIds } from "@/server/modules/lms/scope"
import type { RecordingRow } from "@/components/lms/recordings-list"

// Recordings are the recording links saved on class sessions (Call 5).

function length(start: Date, end: Date) {
  const mins = Math.max(0, Math.round((+end - +start) / 60000))
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return h ? `${h} h ${String(m).padStart(2, "0")} min` : `${m} min`
}

export async function myRecordings(ctx: Context): Promise<RecordingRow[]> {
  await requirePermission(ctx, "lessons", "view")
  let batchIds: string[] | null = null
  if (!(await canDo(ctx, "lessons", "full")))
    batchIds =
      ctx.viewer?.role === "trainer"
        ? await taughtBatchIds(ctx)
        : ((await currentStudent(ctx.db, ctx))?.batchIds ?? [])
  const rows = await ctx.db.classSession.findMany({
    where: {
      recordingUrl: { not: null },
      status: { not: "CANCELLED" },
      ...(batchIds ? { batchId: { in: batchIds } } : {}),
    },
    orderBy: { startsAt: "desc" },
    select: {
      id: true,
      topic: true,
      startsAt: true,
      endsAt: true,
      recordingUrl: true,
      batch: { select: { code: true } },
    },
  })
  return rows.map((r) => ({
    id: r.id,
    title: r.topic,
    batch: r.batch.code,
    dateLabel: formatDate(r.startsAt.toISOString().slice(0, 10)),
    duration: length(r.startsAt, r.endsAt),
    url: r.recordingUrl!,
  }))
}
