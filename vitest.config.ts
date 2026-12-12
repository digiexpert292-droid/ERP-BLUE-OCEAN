import path from "node:path"
import { defineConfig } from "vitest/config"

const alias = {
  "@": path.resolve(__dirname, "src"),
  // Tests run outside React's server environment, where "server-only" throws.
  "server-only": path.resolve(__dirname, "src/test/server-only.ts"),
}

// Two suites: fast unit tests (no database) and database tests that run one
// file at a time against DATABASE_URL_TEST.
export default defineConfig({
  test: {
    projects: [
      {
        resolve: { alias },
        test: {
          name: "unit",
          environment: "node",
          include: ["src/**/*.test.ts"],
          exclude: ["src/**/*.int.test.ts"],
        },
      },
      {
        resolve: { alias },
        test: {
          name: "db",
          environment: "node",
          include: ["src/**/*.int.test.ts"],
          globalSetup: ["src/test/db-global-setup.ts"],
          setupFiles: ["src/test/db-setup.ts"],
          pool: "forks",
          poolOptions: { forks: { singleFork: true } },
        },
      },
    ],
  },
})
