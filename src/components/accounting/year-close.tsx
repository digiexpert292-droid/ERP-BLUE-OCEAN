"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"
import { CheckCircle2, Circle, Lock, LockOpen } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { SectionTitle } from "@/components/shared/info-list"
import { StatusBadge } from "@/components/shared/status-badge"
import { VoucherPrint } from "@/components/accounting/voucher-print"
import type { Account } from "@/lib/accounting-rules"
import { formatDate } from "@/lib/time"
import { cn } from "@/lib/utils"
import { closeYear } from "@/server/modules/accounting/actions"
import type { YearView } from "@/server/modules/accounting/year-close"

/** Financial years: closed ones are locked; an open one closes once its checklist passes. */
export function YearClose({
  years,
  accounts,
  canEdit,
}: {
  years: YearView[]
  accounts: Account[]
  canEdit: boolean
}) {
  const router = useRouter()
  const [saving, start] = useTransition()
  const first = years.find((y) => !y.closed) ?? years[0]!

  const close = (y: YearView) =>
    start(async () => {
      const result = await closeYear({ yearId: y.id })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      toast.success(`${y.name} closed`, {
        description: `${result.data.voucher} moved the year's result to retained earnings. ${result.data.next} is open.`,
      })
      router.refresh()
    })

  return (
    <Tabs defaultValue={first.id}>
      <TabsList className="mb-4">
        {years.map((y) => (
          <TabsTrigger key={y.id} value={y.id} className="gap-1.5 px-3">
            {y.closed ? <Lock /> : <LockOpen />}
            {y.name}
          </TabsTrigger>
        ))}
      </TabsList>
      {years.map((y) => {
        const locked = y.closed
        const ready = !!y.checklist?.every((i) => i.ok)
        return (
          <TabsContent key={y.id} value={y.id}>
            <div className="grid gap-4 xl:grid-cols-[360px_1fr]">
              <Card className="h-fit">
                <CardContent className="grid gap-4">
                  <SectionTitle
                    title={y.name}
                    description={`${formatDate(y.startsOn)} – ${formatDate(y.endsOn)}`}
                    action={
                      <StatusBadge
                        status={locked ? "Closed" : "Open"}
                        tone={locked ? "neutral" : "info"}
                      />
                    }
                  />
                  {locked ? (
                    <p className="text-sm text-muted-foreground">
                      This year is locked. Vouchers dated on or before{" "}
                      {formatDate(y.endsOn)} are refused; correct it with a
                      voucher in the open year.
                    </p>
                  ) : (
                    <>
                      <ul className="grid gap-3">
                        {y.checklist?.map((item) => (
                          <li key={item.label} className="flex gap-2.5">
                            {item.ok ? (
                              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                            ) : (
                              <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                            )}
                            <div className="leading-tight">
                              <p
                                className={cn(
                                  "text-sm font-medium",
                                  !item.ok && "text-muted-foreground",
                                )}
                              >
                                {item.label}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {item.detail}
                              </p>
                            </div>
                          </li>
                        ))}
                      </ul>
                      {canEdit && (
                        <Button
                          disabled={!ready || saving}
                          onClick={() => close(y)}
                        >
                          <Lock /> Close {y.name}
                        </Button>
                      )}
                      {!ready && (
                        <p className="text-xs text-muted-foreground">
                          Every check must pass before the year can be closed.
                        </p>
                      )}
                    </>
                  )}
                </CardContent>
              </Card>
              <div className="grid content-start gap-2">
                <p className="text-sm font-medium">
                  {locked ? "Closing entry" : "Closing entry preview (so far)"}
                </p>
                <VoucherPrint entry={y.closing} accounts={accounts} />
              </div>
            </div>
          </TabsContent>
        )
      })}
    </Tabs>
  )
}
