import type { Context } from "@/server/context/context"
import { createTrainerFor } from "@/server/modules/trainers/trainers"

/** A lead trainer, as every batch needs one before its classes are added. */
export async function addLead(admin: Context, n: number, batchId: string) {
  const t = await createTrainerFor(admin, {
    name: `Lead ${n}`,
    email: `lead${n}@example.com`,
    phone: `+92 302 000000${n}`,
    type: "Visiting",
    qualification: "MS CS",
    subjects: "Programming",
    ratePerHour: "2500",
    monthlySalary: "",
    city: "Lahore",
    switches: {},
    batchIds: [batchId],
  })
  if (!t.ok) throw new Error(t.error)
}
