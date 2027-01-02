import "server-only"
import { inngest } from "./inngest"

// Background work (timed work: see sweep.ts). With INNGEST_EVENT_KEY set the job is sent to Inngest;
// without it (development, tests) the handler runs inline, right away.

export type JobData = {
  "outbox/send": { tenantId: string; ids: string[] }
  "announcements/due": { tenantId?: string }
  "reminders/daily": { tenantId?: string }
}
export type JobName = keyof JobData

export const jobsReady = () => Boolean(process.env.INNGEST_EVENT_KEY)

export async function enqueue<N extends JobName>(
  name: N,
  data: JobData[N],
): Promise<void> {
  if (jobsReady()) {
    await inngest.send({ name, data })
    return
  }
  const { runJob } = await import("./handlers")
  await runJob(name, data)
}
