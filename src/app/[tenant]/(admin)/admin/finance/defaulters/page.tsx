import { permanentRedirect } from "next/navigation"

// Defaulters now live as a tab on the Dues page; old links and bookmarks land there.
export default function DefaultersPage() {
  permanentRedirect("/admin/finance/dues?tab=defaulters")
}
