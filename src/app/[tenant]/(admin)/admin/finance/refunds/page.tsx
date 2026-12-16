import { permanentRedirect } from "next/navigation"

// Refunds now live as a tab on the Payments page; old links and bookmarks land there.
export default function RefundsPage() {
  permanentRedirect("/admin/finance/payments?tab=refunds")
}
