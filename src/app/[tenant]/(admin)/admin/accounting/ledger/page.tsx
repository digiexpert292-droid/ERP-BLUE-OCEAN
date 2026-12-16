import { permanentRedirect } from "next/navigation"

// The general ledger now lives as a tab on the Statements page; old links and bookmarks land there.
export default function LedgerPage() {
  permanentRedirect("/admin/accounting/statements?tab=ledger")
}
