import { permanentRedirect } from "next/navigation"

/** Branding moved: the logo now sits on Settings › Institute. */
export default function BrandingPage() {
  permanentRedirect("/admin/settings")
}
