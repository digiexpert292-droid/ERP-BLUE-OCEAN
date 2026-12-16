import { permanentRedirect } from "next/navigation"

// Bills and vendors now live as a tab on the Expenses page; old links and bookmarks land there.
export default function PayablesPage() {
  permanentRedirect("/admin/finance/expenses?tab=bills")
}
