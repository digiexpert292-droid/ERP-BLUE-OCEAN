import {
  NextResponse,
  type NextFetchEvent,
  type NextRequest,
} from "next/server"
import { getSessionCookie } from "better-auth/cookies"
import { guardRedirect } from "@/lib/guard"
import { lockedModuleFor, moduleForPath } from "@/lib/modules"
import { VISIBLE_PATH_HEADER } from "@/lib/nav-permissions"
import { resolveTenantSlug, tenantRewrite } from "@/lib/tenancy"
import { enabledModulesFor } from "@/server/tenants/modules-cache"

const portals = new Set(["admin", "trainer", "student", "parent", "platform"])

// 1. Optimistic route guard: portals need a session cookie, so signed-out
//    visitors go straight to sign-in. The server checks the session itself and
//    the person's role in each portal layout (requirePortal).
// 2. Module locks: a path whose module is switched off for the institute is
//    rewritten to the locked screen, so that page never renders or sends data.
//    Pages no module owns (sign-in, password reset) never wait for this check:
//    after a quiet spell the database takes seconds to wake. It is woken in the
//    background instead, so it is ready by the time the person signs in.
// 3. The institute is added as the first path segment (`/admin` →
//    `/blue-ocean/admin`), so visible URLs never change. The visible path is
//    passed on in a header so the staff portal can refuse a screen the
//    person's role has no access to, even when the URL is typed.
export async function proxy(request: NextRequest, event: NextFetchEvent) {
  const { pathname, search } = request.nextUrl
  const portal = pathname.split("/")[1] ?? ""

  if (portals.has(portal)) {
    const hasSession = !!getSessionCookie(request, { cookiePrefix: "bo" })
    const verdict = guardRedirect(hasSession)
    if (verdict) {
      const url = new URL(verdict.redirect, request.url)
      if (verdict.redirect === "/login")
        url.searchParams.set("next", pathname + search)
      return NextResponse.redirect(url)
    }
  }

  const target = tenantRewrite(pathname, request.headers.get("host"))
  if (!target) return NextResponse.next()
  const url = request.nextUrl.clone()
  url.pathname = target

  const slug = resolveTenantSlug(request.headers.get("host"))
  if (slug && moduleForPath(pathname)) {
    const enabled = await enabledModulesFor(slug)
    const locked = enabled ? lockedModuleFor(pathname, enabled) : null
    if (locked) url.pathname = `/${slug}/locked/${locked}`
  } else if (slug) {
    event.waitUntil(enabledModulesFor(slug).catch(() => null))
  }

  const headers = new Headers(request.headers)
  headers.set(VISIBLE_PATH_HEADER, pathname)
  return NextResponse.rewrite(url, { request: { headers } })
}

export const config = {
  // Everything except Next.js internals, API routes and files with an extension.
  matcher: ["/((?!_next/|api/|.*\\..*).*)"],
}
