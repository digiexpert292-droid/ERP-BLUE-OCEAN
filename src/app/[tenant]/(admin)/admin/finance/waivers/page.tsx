import { permanentRedirect } from "next/navigation"

// Waivers now live as a tab on the Discounts page; old links and bookmarks land there.
export default function WaiversPage() {
  permanentRedirect("/admin/finance/discounts?tab=waivers")
}
