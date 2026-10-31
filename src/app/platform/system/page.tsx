import type { Metadata } from "next"
import { Card, CardContent } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { SectionTitle } from "@/components/shared/info-list"
import { PageHeader } from "@/components/shared/page-header"
import { StatusBadge, type StatusTone } from "@/components/shared/status-badge"
import { FeatureFlags } from "@/components/platform/feature-flags"
import {
  backups,
  featureFlags,
  legalVersions,
  platformAudit,
  providers,
} from "@/lib/mock/platform"
import { tenants } from "@/lib/mock/tenants"
import { formatDate } from "@/lib/time"

export const metadata: Metadata = { title: "System" }

const tone: Record<string, StatusTone> = {
  OK: "success",
  Running: "info",
  Failed: "danger",
  Connected: "success",
  Degraded: "warning",
  "Not connected": "neutral",
}

const nameOf = (slug: string) =>
  tenants.find((t) => t.slug === slug)?.branding.displayName ?? slug

const tabs = [
  { value: "audit", label: "Audit log" },
  { value: "flags", label: "Feature flags" },
  { value: "backups", label: "Backups" },
  { value: "providers", label: "Providers" },
  { value: "legal", label: "Legal" },
]

export default function SystemPage() {
  return (
    <>
      <PageHeader
        title="System"
        description="Audit trail, features being rolled out, backups and outside services."
      />
      <Tabs defaultValue="audit">
        <div className="mb-4 overflow-x-auto overflow-y-hidden p-0.5">
          <TabsList>
            {tabs.map((t) => (
              <TabsTrigger key={t.value} value={t.value} className="px-3">
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        <TabsContent value="audit">
          <Card>
            <CardContent>
              <SectionTitle
                title="Audit log"
                description="Every change made by the product team."
              />
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Time</TableHead>
                      <TableHead>Who</TableHead>
                      <TableHead>Action</TableHead>
                      <TableHead>Institute</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {platformAudit.map((a) => (
                      <TableRow key={a.id}>
                        <TableCell className="text-xs whitespace-nowrap text-muted-foreground">
                          {a.time}
                        </TableCell>
                        <TableCell>{a.who}</TableCell>
                        <TableCell>{a.action}</TableCell>
                        <TableCell>{nameOf(a.target)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="flags">
          <Card>
            <CardContent>
              <SectionTitle
                title="Feature flags"
                description="Turn features on for everyone, beta institutes, or the team only."
              />
              <FeatureFlags flags={featureFlags} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="backups">
          <Card>
            <CardContent>
              <SectionTitle
                title="Backups"
                description="Nightly at 02:00 (PKT), kept for 30 days, per institute."
              />
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Institute</TableHead>
                      <TableHead>Last backup</TableHead>
                      <TableHead className="text-right">Size</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {backups.map((b) => (
                      <TableRow key={b.slug}>
                        <TableCell className="font-medium">
                          {nameOf(b.slug)}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {b.last}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {b.sizeGb.toFixed(1)} GB
                        </TableCell>
                        <TableCell>
                          <StatusBadge
                            status={b.status}
                            tone={tone[b.status]}
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="providers">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {providers.map((p) => (
              <Card key={p.id} className="gap-0 p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">
                      {p.kind}
                    </p>
                    <p className="font-semibold">{p.name}</p>
                  </div>
                  <StatusBadge status={p.status} tone={tone[p.status]} />
                </div>
                <p className="mt-2 text-sm text-muted-foreground">{p.note}</p>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="legal">
          <Card>
            <CardContent>
              <SectionTitle
                title="Legal documents"
                description="Institutes accept each new version at their next sign-in."
              />
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Document</TableHead>
                      <TableHead>Version</TableHead>
                      <TableHead>Published</TableHead>
                      <TableHead>Accepted by</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {legalVersions.map((l) => (
                      <TableRow key={l.doc}>
                        <TableCell className="font-medium">{l.doc}</TableCell>
                        <TableCell className="font-mono text-xs">
                          {l.version}
                        </TableCell>
                        <TableCell>{formatDate(l.published)}</TableCell>
                        <TableCell className="text-muted-foreground">
                          {l.accepted}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </>
  )
}
