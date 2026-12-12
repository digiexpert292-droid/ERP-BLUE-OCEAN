import type { ErrorEvent } from "@sentry/nextjs"

// Sentry settings shared by the server and the browser. Errors only (no
// performance tracing, no session replay), and nothing about the person:
// no user, cookies, headers, form data or query string leave the app.

/** Removes anything that could identify a person from an error report. */
export function scrubEvent(event: ErrorEvent): ErrorEvent {
  delete event.user
  if (event.request) {
    delete event.request.cookies
    delete event.request.headers
    delete event.request.data
    delete event.request.query_string
    if (event.request.url) event.request.url = event.request.url.split("?")[0]
  }
  return event
}

export function sentryOptions(dsn: string) {
  return {
    dsn,
    environment: process.env.NODE_ENV,
    sendDefaultPii: false,
    tracesSampleRate: 0,
    beforeSend: scrubEvent,
  }
}
