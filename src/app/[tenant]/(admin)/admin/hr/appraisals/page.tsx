import { permanentRedirect } from "next/navigation"

// Onboarding and appraisals now live on the HR overview; old links land there.
export default function MovedToHrOverview() {
  permanentRedirect("/admin/hr")
}
