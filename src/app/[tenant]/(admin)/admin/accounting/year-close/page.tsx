import { permanentRedirect } from "next/navigation"

// Year close now lives as a tab on the Chart of accounts page; old links and bookmarks land there.
export default function YearClosePage() {
  permanentRedirect("/admin/accounting?tab=year-close")
}
