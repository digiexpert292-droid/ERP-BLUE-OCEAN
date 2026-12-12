// Vercel's build (vercel.json → `npm run vercel-build`). A production deploy
// first brings the live database up to date (`prisma migrate deploy`, which
// only applies migrations not yet run), then builds. Preview deploys only
// build, so they never change the live database.
import { execSync } from "node:child_process"

const run = (command) => execSync(command, { stdio: "inherit" })

if (process.env.VERCEL_ENV === "production") {
  if (!process.env.DIRECT_URL)
    throw new Error("Set DIRECT_URL (Neon's direct connection) for migrations.")
  run("npx prisma migrate deploy")
}
run("npx next build")
