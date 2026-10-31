"use client"

import { IdCard, Printer } from "lucide-react"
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
import { initials } from "@/lib/format"
import { TenantLogo, TenantText } from "@/components/layout/tenant-provider"

export type IdCardData = {
  id: string
  name: string
  programme: string
  batch: string
  validTill: string
  bloodGroup?: string
  emergencyPhone: string
}

/** Placeholder "QR" pattern derived from the ID; the backend phase swaps in a real QR code. */
function PseudoQr({ value }: { value: string }) {
  const size = 11
  let h = [...value].reduce((a, c) => (a * 33 + c.charCodeAt(0)) >>> 0, 5381)
  const cells: boolean[] = []
  for (let i = 0; i < size * size; i++) {
    h = (h * 1103515245 + 12345) >>> 0
    cells.push((h >>> 16) % 2 === 0)
  }
  const finder = (x: number, y: number) =>
    (x < 3 && y < 3) || (x >= size - 3 && y < 3) || (x < 3 && y >= size - 3)
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className="size-full"
      shapeRendering="crispEdges"
      aria-hidden
    >
      {cells.map((on, i) => {
        const x = i % size
        const y = Math.floor(i / size)
        return on || finder(x, y) ? (
          <rect key={i} x={x} y={y} width={1} height={1} fill="#0b1f44" />
        ) : null
      })}
    </svg>
  )
}

export function IdCardDialog({ data }: { data: IdCardData }) {
  return (
    <Dialog>
      <DialogTrigger render={<Button variant="outline" />}>
        <IdCard /> ID card
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Student ID card</DialogTitle>
          <DialogDescription>
            Front and back, printed at standard card size (85.6 × 54 mm).
          </DialogDescription>
        </DialogHeader>

        <div className="print-area flex flex-wrap justify-center gap-4 py-2">
          {/* Front */}
          <div className="id-card relative flex aspect-[85.6/54] w-[324px] flex-col overflow-hidden rounded-xl bg-white text-navy-900 shadow-lg ring-1 ring-black/10">
            <div className="flex items-center gap-2 bg-gradient-to-r from-navy-900 to-navy-700 px-3 py-2 text-white">
              <TenantLogo size={24} className="size-6 rounded bg-white p-0.5" />
              <div className="leading-none">
                <p className="font-display text-[11px] font-bold tracking-wide">
                  <TenantText field="wordmark" />
                </p>
                <p className="text-[7px] tracking-[0.18em] text-wave-400 uppercase">
                  <TenantText field="subline" />
                </p>
              </div>
              <span className="ml-auto rounded bg-white/15 px-1.5 py-0.5 text-[8px] font-semibold tracking-wider uppercase">
                Student
              </span>
            </div>
            <div className="flex flex-1 gap-3 p-3">
              <div className="grid w-[70px] shrink-0 place-items-center rounded-md bg-wave-100 text-xl font-semibold text-navy-700">
                {initials(data.name)}
              </div>
              <div className="min-w-0 flex-1 text-[9px] leading-tight">
                <p className="truncate text-[13px] font-bold">{data.name}</p>
                <p className="mt-0.5 font-mono text-[10px] font-semibold text-ocean-600">
                  {data.id}
                </p>
                <p className="mt-1.5 text-gray-500">Programme</p>
                <p className="truncate font-medium">{data.programme}</p>
                <p className="mt-1 text-gray-500">Batch</p>
                <p className="truncate font-medium">{data.batch}</p>
              </div>
              <div className="flex w-[52px] shrink-0 flex-col items-center justify-end gap-1">
                <div className="size-[52px] rounded bg-white p-0.5 ring-1 ring-gray-200">
                  <PseudoQr value={data.id} />
                </div>
                <p className="text-[7px] text-gray-500">
                  Valid till {data.validTill}
                </p>
              </div>
            </div>
            <div className="h-1.5 bg-gradient-to-r from-wave-400 via-ocean-500 to-navy-700" />
          </div>

          {/* Back */}
          <div className="id-card flex aspect-[85.6/54] w-[324px] flex-col overflow-hidden rounded-xl bg-white p-3 text-[9px] leading-snug text-navy-900 shadow-lg ring-1 ring-black/10">
            <p className="font-semibold tracking-wide text-navy-700 uppercase">
              Card holder information
            </p>
            <div className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1">
              <span className="text-gray-500">Emergency contact</span>
              <span className="font-medium">{data.emergencyPhone}</span>
              <span className="text-gray-500">Blood group</span>
              <span className="font-medium">{data.bloodGroup ?? "—"}</span>
            </div>
            <p className="mt-2 text-gray-500">
              This card is the property of <TenantText field="legalName" /> and
              must be shown on request. If found, please return it to the campus
              front desk.
            </p>
            <div className="mt-auto flex items-end justify-between">
              <div>
                <p className="text-gray-500">
                  <TenantText field="websiteHost" />
                </p>
                <p className="text-gray-500">
                  <TenantText field="phone" />
                </p>
              </div>
              <div className="text-center">
                <p className="font-display text-[11px] italic">A. Khan</p>
                <p className="border-t border-gray-300 pt-0.5 text-[7px] text-gray-500">
                  Director
                </p>
              </div>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button onClick={() => window.print()}>
            <Printer /> Print card
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
