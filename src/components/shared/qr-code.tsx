import QRCode from "qrcode"
import { cn } from "@/lib/utils"

/** Scannable QR code drawn as one SVG path (works on server and client). */
export function QrCode({
  value,
  className,
  title,
}: {
  value: string
  className?: string
  title?: string
}) {
  const { modules } = QRCode.create(value, { errorCorrectionLevel: "M" })
  const size = modules.size
  let d = ""
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++)
      if (modules.data[y * size + x]) d += `M${x + 2} ${y + 2}h1v1h-1z`
  return (
    <svg
      viewBox={`0 0 ${size + 4} ${size + 4}`}
      className={cn("bg-white", className)}
      role="img"
      aria-label={title ?? `QR code for ${value}`}
      shapeRendering="crispEdges"
    >
      <path d={d} fill="#0b1f3a" />
    </svg>
  )
}
