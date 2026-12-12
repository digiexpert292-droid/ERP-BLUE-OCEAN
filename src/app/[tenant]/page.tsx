import { redirect } from "next/navigation"

// The campus system opens on the sign-in page; there is no public home page.
export default function InstituteHomePage() {
  redirect("/login")
}
