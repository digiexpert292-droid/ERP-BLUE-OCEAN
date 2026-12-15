import "dotenv/config"

// Database tests always run against the test database, never the dev one.
// Every test file runs this in the same process, so the dev URL is kept aside
// the first time and the check stays correct for later files.
const test = process.env.DATABASE_URL_TEST
if (!test)
  throw new Error("Set DATABASE_URL_TEST in .env to run database tests.")

process.env.DATABASE_URL_DEV ??= process.env.DATABASE_URL
if (test === process.env.DATABASE_URL_DEV)
  throw new Error("DATABASE_URL_TEST must point at a different database.")

process.env.DATABASE_URL = test
process.env.DIRECT_URL = test
