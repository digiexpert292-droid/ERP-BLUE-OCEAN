import { permanentRedirect } from "next/navigation"

// Discussions is switched off for now: the menu no longer shows it and an old
// link lands on the home page. The forum code and data are kept.
export default function DiscussionsPage() {
  permanentRedirect("/trainer")
}
