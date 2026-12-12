import * as Sentry from "@sentry/nextjs"
import { sentryOptions } from "@/lib/sentry-options"

// Browser errors go to Sentry when NEXT_PUBLIC_SENTRY_DSN is set; otherwise
// nothing is sent.

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN
if (dsn) Sentry.init(sentryOptions(dsn))
