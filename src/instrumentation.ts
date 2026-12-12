import * as Sentry from "@sentry/nextjs"

// Runs once when a server starts. In production it refuses to start with a
// missing or weak setting (clear message in the logs instead of odd failures
// later), then turns on Sentry when SENTRY_DSN is set.

export async function register() {
  if (
    process.env.NEXT_RUNTIME === "nodejs" &&
    process.env.NODE_ENV === "production"
  ) {
    const { productionEnvProblems } = await import("@/server/env-rules")
    const problems = productionEnvProblems(process.env)
    if (problems.length)
      throw new Error(
        `The app is not set up for production:\n- ${problems.join("\n- ")}`,
      )
  }

  const dsn = process.env.SENTRY_DSN
  if (dsn) {
    const { sentryOptions } = await import("@/lib/sentry-options")
    Sentry.init(sentryOptions(dsn))
  }
}

/** Server errors (pages, route handlers, server actions, proxy) go to Sentry. */
export const onRequestError = Sentry.captureRequestError
