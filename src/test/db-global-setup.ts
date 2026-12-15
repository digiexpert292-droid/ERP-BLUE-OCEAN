import "dotenv/config"
import { execSync } from "node:child_process"

// Brings the test database up to the latest migration once per test run.
export default function setup() {
  const url = process.env.DATABASE_URL_TEST
  if (!url)
    throw new Error("Set DATABASE_URL_TEST in .env to run database tests.")
  if (url === process.env.DATABASE_URL)
    throw new Error("DATABASE_URL_TEST must point at a different database.")
  execSync("npx prisma migrate deploy", {
    stdio: "inherit",
    // prisma.config prefers DIRECT_URL, so both must name the test database.
    env: { ...process.env, DATABASE_URL: url, DIRECT_URL: url },
  })
}
