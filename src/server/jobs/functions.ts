import "server-only"
import { inngest } from "./inngest"
import { runJob } from "./handlers"

// Inngest functions: one per job, plus the two crons (PKT = UTC+5).

const outboxSend = inngest.createFunction(
  { id: "outbox-send", triggers: { event: "outbox/send" } },
  async ({ event }) =>
    runJob("outbox/send", event.data as { tenantId: string; ids: string[] }),
)

const announcementsDue = inngest.createFunction(
  {
    id: "announcements-due",
    triggers: [{ cron: "*/5 * * * *" }, { event: "announcements/due" }],
  },
  async () => runJob("announcements/due", {}),
)

const remindersDaily = inngest.createFunction(
  {
    id: "reminders-daily",
    triggers: [{ cron: "0 3 * * *" }, { event: "reminders/daily" }],
  },
  async () => runJob("reminders/daily", {}),
)

export const functions = [outboxSend, announcementsDue, remindersDaily]
