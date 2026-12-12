import "dotenv/config"
import { PrismaPg } from "@prisma/adapter-pg"
import { PrismaClient } from "@/generated/prisma/client"
import { seed } from "./seed"

// `npm run db:seed`: fills the dev database with Blue Ocean's starting data.

async function main() {
  const password = process.env.SEED_ADMIN_PASSWORD
  if (!password || password.length < 8) {
    throw new Error("Set SEED_ADMIN_PASSWORD (8+ characters) in .env first.")
  }
  const db = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  })
  try {
    await seed(db, password)
    console.info("Seed done: Blue Ocean, its roles and the first two accounts.")
  } finally {
    await db.$disconnect()
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
