"use server"

import type { ActionResult } from "@/server/actions/define-action"
import { getContext } from "@/server/context/context"
import { deleteEventFor } from "./events"
import type { Receipt, TicketStatus } from "@/lib/comms-rules"
import {
  markAnnouncementReadFor,
  readReceipts,
  deleteAnnouncementFor,
  saveAnnouncementFor,
} from "./announcements"
import {
  cancelEventFor,
  markEventAttendanceFor,
  rsvpFor,
  saveEventFor,
} from "./events"
import { readThreadFor, sendMessageFor } from "./messages"
import { markReadFor, saveRuleFor } from "./notifications"
import { deleteTemplateFor, saveTemplateFor } from "./templates"
import { raiseTicketFor, replyTicketFor, updateTicketFor } from "./tickets"

// ---------- Notifications ----------

export async function markNotificationsRead(
  raw: unknown,
): Promise<ActionResult<{ count: number }>> {
  return markReadFor(await getContext(), raw)
}

export async function saveNotificationRule(
  raw: unknown,
): Promise<ActionResult<{ key: string }>> {
  return saveRuleFor(await getContext(), raw)
}

// ---------- Templates ----------

export async function saveTemplate(
  raw: unknown,
): Promise<ActionResult<{ id: string; created: boolean }>> {
  return saveTemplateFor(await getContext(), raw)
}

export async function deleteTemplate(raw: unknown) {
  return deleteTemplateFor(await getContext(), raw)
}

// ---------- Announcements ----------

export async function saveAnnouncement(
  raw: unknown,
): Promise<
  ActionResult<{ id: string; status: "Sent" | "Scheduled" | "Draft" }>
> {
  return saveAnnouncementFor(await getContext(), raw)
}

export async function deleteAnnouncement(
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return deleteAnnouncementFor(await getContext(), raw)
}

export async function markAnnouncementRead(
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return markAnnouncementReadFor(await getContext(), raw)
}

/** Read receipts for the author or the desk (empty for anyone else). */
export async function announcementReceipts(id: string): Promise<Receipt[]> {
  try {
    return await readReceipts(await getContext(), String(id))
  } catch {
    return []
  }
}

// ---------- Events ----------

export async function saveEvent(
  raw: unknown,
): Promise<ActionResult<{ id: string; created: boolean }>> {
  return saveEventFor(await getContext(), raw)
}

export async function cancelEvent(
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return cancelEventFor(await getContext(), raw)
}

export async function rsvp(
  raw: unknown,
): Promise<ActionResult<{ title: string; answer: string }>> {
  return rsvpFor(await getContext(), raw)
}

export async function markEventAttendance(
  raw: unknown,
): Promise<ActionResult<{ title: string; count: number }>> {
  return markEventAttendanceFor(await getContext(), raw)
}

// ---------- Messages ----------

export async function sendMessage(
  raw: unknown,
): Promise<ActionResult<{ threadId: string }>> {
  return sendMessageFor(await getContext(), raw)
}

export async function readThread(
  raw: unknown,
): Promise<ActionResult<{ threadId: string }>> {
  return readThreadFor(await getContext(), raw)
}

// ---------- Tickets ----------

export async function raiseTicket(
  raw: unknown,
): Promise<ActionResult<{ id: string; number: string }>> {
  return raiseTicketFor(await getContext(), raw)
}

export async function replyTicket(
  raw: unknown,
): Promise<ActionResult<{ number: string; status: TicketStatus }>> {
  return replyTicketFor(await getContext(), raw)
}

export async function updateTicket(
  raw: unknown,
): Promise<ActionResult<{ number: string }>> {
  return updateTicketFor(await getContext(), raw)
}

export async function deleteEvent(raw: unknown) {
  return deleteEventFor(await getContext(), raw)
}
