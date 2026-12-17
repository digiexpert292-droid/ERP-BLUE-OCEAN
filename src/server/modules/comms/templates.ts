import "server-only"
import { z } from "zod"
import {
  templateVariables,
  variablesIn,
  type Template,
} from "@/lib/comms-rules"
import { ActionError, runAction } from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"

// Message templates: wording for automatic emails, SMS and WhatsApp
// messages. Only known {{variables}} may be used.

const channelFromDb = {
  EMAIL: "Email",
  SMS: "SMS",
  WHATSAPP: "WhatsApp",
} as const
const channelToDb = {
  Email: "EMAIL",
  SMS: "SMS",
  WhatsApp: "WHATSAPP",
} as const

export const SMS_MAX = 320

export async function listTemplates(ctx: Context): Promise<Template[]> {
  const rows = await ctx.db.messageTemplate.findMany({
    orderBy: { name: "asc" },
  })
  return rows.map((t) => ({
    id: t.id,
    name: t.name,
    channel: channelFromDb[t.channel],
    subject: t.subject ?? undefined,
    body: t.body,
    variables: (t.variables as string[]) ?? [],
  }))
}

const templateSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().trim().min(3, "Give the template a name.").max(120),
    channel: z.enum(["Email", "SMS", "WhatsApp"]),
    subject: z.string().trim().max(200).optional(),
    body: z.string().trim().min(1, "Write the message.").max(10_000),
  })
  .refine((v) => v.channel !== "Email" || !!v.subject, {
    message: "An email needs a subject.",
    path: ["subject"],
  })
  .refine((v) => v.channel !== "SMS" || v.body.length <= SMS_MAX, {
    message: `An SMS can be at most ${SMS_MAX} characters.`,
    path: ["body"],
  })

export function saveTemplateFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: templateSchema,
      module: "communication",
      permission: { module: "settings", level: "full" },
      audit: (input, r: { id: string; created: boolean }) => ({
        action: r.created ? "create" : "update",
        module: "settings",
        recordType: "message_template",
        recordId: r.id,
        summary: `${r.created ? "Added" : "Edited"} template “${input.name}”`,
      }),
    },
    async ({ tx }, input) => {
      const subject = input.channel === "Email" ? input.subject : undefined
      const used = variablesIn(`${subject ?? ""}\n${input.body}`)
      const unknown = used.filter((v) => !templateVariables.includes(v))
      if (unknown.length) {
        const msg = `Unknown variable: ${unknown.join(", ")}`
        throw new ActionError(msg, { body: [msg] })
      }
      const data = {
        name: input.name,
        channel: channelToDb[input.channel],
        subject: subject ?? null,
        body: input.body,
        variables: used,
      }
      if (input.id) {
        const found = await tx.messageTemplate.findFirst({
          where: { id: input.id },
          select: { id: true },
        })
        if (!found) throw new ActionError("This template no longer exists.")
        await tx.messageTemplate.update({ where: { id: found.id }, data })
        return { id: found.id, created: false }
      }
      const row = await tx.messageTemplate.create({
        data: { ...data, tenantId: ctx.tenantId },
      })
      return { id: row.id, created: true }
    },
    raw,
  )
}

/** Deletes a template; automatic notifications that used it fall back to their built-in wording. */
export function deleteTemplateFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: z.object({ id: z.string().min(1) }),
      module: "communication",
      permission: { module: "settings", level: "full" },
      audit: (_input, r: { id: string; name: string }) => ({
        action: "delete",
        module: "settings",
        recordType: "message_template",
        recordId: r.id,
        summary: `Deleted template “${r.name}”`,
      }),
    },
    async ({ tx }, input) => {
      const found = await tx.messageTemplate.findFirst({
        where: { id: input.id },
        select: { id: true, name: true },
      })
      if (!found) throw new ActionError("This template no longer exists.")
      await tx.messageTemplate.delete({ where: { id: found.id } })
      return found
    },
    raw,
  )
}
