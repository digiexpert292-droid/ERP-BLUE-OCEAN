import { permanentRedirect } from "next/navigation"

// Budgets now live as a tab on the Statements page; old links and bookmarks land there.
export default function BudgetsPage() {
  permanentRedirect("/admin/accounting/statements?tab=budgets")
}
