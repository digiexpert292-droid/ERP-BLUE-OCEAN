// Settings the live app cannot run without. Pure: the caller passes the
// environment, so the rules are tested without touching process.env.

type Env = Record<string, string | undefined>

const R2_KEYS = [
  "R2_ACCOUNT_ID",
  "R2_ACCESS_KEY_ID",
  "R2_SECRET_ACCESS_KEY",
  "R2_BUCKET",
] as const

const set = (env: Env, key: string) => Boolean(env[key]?.trim())

/** A production build run on this machine (e.g. a demo) may use plain http. */
const isLocal = (url: string) =>
  /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/.test(url)

/**
 * What is missing or wrong for a production server, one line each; empty when
 * all is well. On Vercel the disk is read-only, so files must go to R2; on a
 * server of our own, local disk still works.
 */
export function productionEnvProblems(env: Env): string[] {
  const problems: string[] = []
  if (!set(env, "DATABASE_URL")) problems.push("DATABASE_URL is not set.")

  const secret = env.BETTER_AUTH_SECRET?.trim() ?? ""
  if (secret.length < 32)
    problems.push("BETTER_AUTH_SECRET must be at least 32 characters.")

  const url = env.BETTER_AUTH_URL?.trim() ?? ""
  if (!url) problems.push("BETTER_AUTH_URL is not set.")
  else if (!url.startsWith("https://") && !isLocal(url))
    problems.push("BETTER_AUTH_URL must start with https:// in production.")

  if (set(env, "VERCEL")) {
    const missing = R2_KEYS.filter((k) => !set(env, k))
    if (missing.length)
      problems.push(
        `File storage needs R2 on Vercel; missing: ${missing.join(", ")}.`,
      )
  }
  return problems
}
