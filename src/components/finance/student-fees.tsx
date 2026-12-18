"use client"

import { CreditCard, Printer, ReceiptText } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { ReceiptView, type ReceiptData } from "@/components/finance/shared"

export function ReceiptDialog({
  data,
  voided = false,
}: {
  data: ReceiptData
  voided?: boolean
}) {
  return (
    <Dialog>
      <DialogTrigger render={<Button variant="ghost" size="sm" />}>
        <ReceiptText /> {data.receipt}
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Receipt {data.receipt}</DialogTitle>
          <DialogDescription>Print or save it as PDF.</DialogDescription>
        </DialogHeader>
        <div className="print-area max-h-[65vh] overflow-y-auto">
          <ReceiptView data={data} voided={voided} />
        </div>
        <DialogFooter>
          <Button onClick={() => window.print()}>
            <Printer /> Print
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function PayOnlineButton({ amount }: { amount: string }) {
  return (
    <Button
      onClick={() =>
        toast.info("Online payment is coming soon", {
          description: `Pay ${amount} by bank transfer for now and upload the slip under Help → New ticket.`,
        })
      }
    >
      <CreditCard /> Pay online
    </Button>
  )
}
