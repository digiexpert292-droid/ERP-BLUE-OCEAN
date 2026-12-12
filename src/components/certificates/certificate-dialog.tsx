"use client"

import { Eye, Printer } from "lucide-react"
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
import {
  CertificateView,
  type CertificateData,
} from "@/components/exams/exam-ui"
import type { CertificateTemplate } from "@/lib/exam-rules"

export function CertificateDialog({
  template,
  data,
}: {
  template: CertificateTemplate
  data: CertificateData
}) {
  return (
    <Dialog>
      <DialogTrigger render={<Button variant="outline" size="sm" />}>
        <Eye /> View
      </DialogTrigger>
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>{template.heading}</DialogTitle>
          <DialogDescription>
            Print it, or choose “Save as PDF” in the print dialog.
          </DialogDescription>
        </DialogHeader>
        <div className="print-area max-h-[65vh] overflow-y-auto">
          <CertificateView template={template} data={data} />
        </div>
        <DialogFooter>
          <Button onClick={() => window.print()}>
            <Printer /> Print / PDF
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
