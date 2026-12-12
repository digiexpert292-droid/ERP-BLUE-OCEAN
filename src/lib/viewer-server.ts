import "server-only"
import { can, type ModuleKey, type RoleKey } from "@/lib/rbac"
import { getSignedIn } from "@/server/auth/viewer"

// The signed-in institute member. Reads the session, so callers sit inside
// <Suspense>. Server only.

export type Viewer = { userId: string; name: string; role: RoleKey }

export async function getViewer(): Promise<Viewer | null> {
  const signedIn = await getSignedIn()
  if (signedIn?.kind !== "institute") return null
  return {
    userId: signedIn.membershipId,
    name: signedIn.name,
    role: signedIn.role,
  }
}

/** Whether the signed-in member may view a permission module (default role matrix). */
export async function viewerCan(module: ModuleKey): Promise<boolean> {
  const viewer = await getViewer()
  return (
    !!viewer && can({ id: viewer.userId, role: viewer.role }, "view", module)
  )
}
