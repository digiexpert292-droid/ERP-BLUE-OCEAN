import { ShieldCheck } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { VerifyForm } from "@/components/certificates/verify-form"

export default function VerifyPage() {
  return (
    <Card>
      <CardContent className="grid gap-5">
        <div>
          <span className="mb-4 grid size-11 place-items-center rounded-xl bg-wave-100 text-navy-700 dark:bg-wave-400/15 dark:text-wave-400">
            <ShieldCheck className="size-5" />
          </span>
          <h1 className="text-2xl font-semibold tracking-tight">
            Verify a certificate
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Scan the QR code on the certificate, or type the number printed next
            to it.
          </p>
        </div>
        <VerifyForm />
      </CardContent>
    </Card>
  )
}
