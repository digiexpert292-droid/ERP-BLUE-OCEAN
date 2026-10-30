import { NextResponse, type NextRequest } from "next/server"
import { portalForRole } from "@/lib/rbac"
import { SESSION_COOKIE, decodeSession } from "@/lib/session"

// Optimistic route guard: signed-out visitors go to sign-in, and each role stays in
// its own portal. Real authorization is enforced again in the API (backend phase).
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl
  const session = decodeSession(request.cookies.get(SESSION_COOKIE)?.value)

  if (!session) {
    const login = new URL("/login", request.url)
    login.searchParams.set("next", pathname + search)
    return NextResponse.redirect(login)
  }

  const portal = pathname.split("/")[1]
  if (portal !== portalForRole(session.role)) {
    return NextResponse.redirect(new URL("/forbidden", request.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: ["/admin/:path*", "/trainer/:path*", "/student/:path*"],
}
