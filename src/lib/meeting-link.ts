import { z } from "zod"

/** "meet.google.com/abc" → "https://meet.google.com/abc". */
const withScheme = (v: string) =>
  v && !/^[a-z][a-z\d+.-]*:/i.test(v) ? `https://${v}` : v

/** A Google Meet, Zoom, Teams or any other web meeting link; "" for none. */
export const meetingLink = z
  .string()
  .trim()
  .transform(withScheme)
  .pipe(
    z.union([
      z.literal(""),
      z
        .url({
          protocol: /^https?$/,
          hostname: /\./,
          error: "Enter a full link, e.g. https://meet.google.com/abc-defg-hij",
        })
        .max(255, "This link is too long."),
    ]),
  )
