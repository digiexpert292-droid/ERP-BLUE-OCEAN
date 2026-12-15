import type { NextConfig } from "next"

// Sent with every page: no framing by other sites, no type guessing, no full
// URLs to other sites, and no camera, microphone or location access.
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains",
  },
]

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }]
  },
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // forbidden(): a page the person may not open shows the 403 page.
    authInterrupts: true,
    // Lesson files, materials and submissions are uploaded through server
    // actions; files may be up to 4 MB (src/server/storage/rules.ts).
    serverActions: { bodySizeLimit: "5mb" },
  },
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
