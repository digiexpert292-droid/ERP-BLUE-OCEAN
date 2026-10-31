import { NextResponse, type NextRequest } from "next/server"
import { portalForRole } from "@/lib/rbac"
import { SESSION_COOKIE, decodeSession } from "@/lib/session"
import { tenantRewrite } from "@/lib/tenancy"

const portals = new Set(["admin", "trainer", "student"])

// 1. Optimistic route guard: signed-out visitors go to sign-in, and each role stays
//    in its own portal. Real authorization is enforced again in the API (backend phase).
// 2. The institute comes from the sub-domain and is added as the first path segment
//    (`greenvalley.localhost/admin` → `/greenvalley/admin`), so visible URLs never change.
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl
  const portal = pathname.split("/")[1] ?? ""

  if (portals.has(portal)) {
    const session = decodeSession(request.cookies.get(SESSION_COOKIE)?.value)
    if (!session) {
      const login = new URL("/login", request.url)
      login.searchParams.set("next", pathname + search)
      return NextResponse.redirect(login)
    }
    if (portal !== portalForRole(session.role)) {
      return NextResponse.redirect(new URL("/forbidden", request.url))
    }
  }

  const target = tenantRewrite(pathname, request.headers.get("host"))
  if (!target) return NextResponse.next()
  const url = request.nextUrl.clone()
  url.pathname = target
  return NextResponse.rewrite(url)
}

export const config = {
  // Everything except Next.js internals, API routes and files with an extension.
  matcher: ["/((?!_next/|api/|.*\\..*).*)"],
}
