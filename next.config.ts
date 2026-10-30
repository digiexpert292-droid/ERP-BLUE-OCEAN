import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  cacheComponents: true,
  // The site root has no page of its own; signed-out users land on sign-in
  // and proxy.ts sends signed-in users on to their portal.
  async redirects() {
    return [{ source: "/", destination: "/login", permanent: false }]
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
}

export default nextConfig
