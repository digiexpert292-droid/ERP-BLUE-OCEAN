import type { Metadata } from "next"
import { Suspense } from "react"
import Link from "next/link"
import { notFound } from "next/navigation"
import {
  Award,
  CalendarCheck,
  CreditCard,
  FileCheck2,
  FileClock,
  FileX2,
  GraduationCap,
  Mail,
  MapPin,
  MessageSquare,
  Pencil,
  Phone,
  UserPlus,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { InfoList, SectionTitle } from "@/components/shared/info-list"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { ProfileHeader } from "@/components/shared/profile-header"
import { StatCard } from "@/components/shared/stat-card"
import { StatusBadge, type StatusTone } from "@/components/shared/status-badge"
import { IdCardDialog } from "@/components/people/id-card-dialog"
import { NotesPanel } from "@/components/people/notes-panel"
import {
  batchById,
  courseById,
  intakeById,
  programmeOf,
  roomById,
} from "@/lib/mock/academics"
import {
  enrolments,
  guardianById,
  studentById,
  students,
  trainerById,
} from "@/lib/mock/people"
import {
  feeSummaryFor,
  invoicesForStudent,
  paymentsForStudent,
} from "@/lib/mock/finance"
import { resultsFor } from "@/lib/mock/exams"
import {
  attendanceFor,
  timelineFor,
  type TimelineEvent,
} from "@/lib/mock/student-records"
import { formatMoney } from "@/lib/format"
import { formatDate } from "@/lib/time"
import { cn } from "@/lib/utils"

export function generateStaticParams() {
  return students.map((s) => ({ id: s.id }))
}

export async function generateMetadata({
  params,
}: PageProps<"/[tenant]/admin/students/[id]">): Promise<Metadata> {
  const { id } = await params
  return { title: studentById(id)?.name ?? "Student" }
}

const gradeTone: Record<string, StatusTone> = {
  Distinction: "success",
  Merit: "info",
  Pass: "neutral",
  Refer: "danger",
}

const timelineStyle: Record<TimelineEvent["type"], string> = {
  enrolment: "bg-navy-700 text-white",
  payment: "bg-success text-white",
  attendance: "bg-warning text-white",
  result: "bg-ocean-500 text-white",
  note: "bg-muted-foreground text-white",
  document: "bg-wave-400 text-navy-950",
}

async function StudentProfilePageContent({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const s = studentById(id)
  if (!s) notFound()

  const batch = batchById(s.batchId)
  const course = courseById(batch.courseId)
  const programme = programmeOf(batch.courseId)
  const guardian = guardianById(s.guardianId)
  const attendance = attendanceFor(s)
  const results = resultsFor(s)
  const fee = feeSummaryFor(s)
  const studentInvoices = invoicesForStudent(s.id)
  const receipts = paymentsForStudent(s.id)
  const money = (n: number) => formatMoney(n, fee.currency)
  const fees = studentInvoices
    .filter((i) => i.status !== "Cancelled")
    .flatMap((inv) =>
      inv.instalments.map((i) => ({
        ...i,
        invoiceId: inv.id,
        receipt: receipts.find(
          (p) => p.invoiceId === inv.id && p.allocations[0]?.label === i.label,
        ),
      })),
    )
  const timeline = timelineFor(s)
  const studentEnrolments = enrolments.filter((e) => e.studentId === s.id)
  const counts = {
    Present: attendance.filter((a) => a.mark === "Present").length,
    Late: attendance.filter((a) => a.mark === "Late").length,
    Absent: attendance.filter((a) => a.mark === "Absent").length,
    Excused: attendance.filter((a) => a.mark === "Excused").length,
  }

  return (
    <>
      <ProfileHeader
        backHref="/admin/students"
        backLabel="Students"
        avatar
        title={s.name}
        subtitle={`${s.id} · ${course.name}`}
        badges={
          <>
            <StatusBadge status={s.status} />
            <StatusBadge
              status={`Fees ${fee.status.toLowerCase()}`}
              tone={
                fee.status === "Paid"
                  ? "success"
                  : fee.status === "Partial"
                    ? "warning"
                    : "danger"
              }
            />
          </>
        }
        meta={[
          {
            icon: GraduationCap,
            label: `${batch.code} · ${intakeById(batch.intakeId).name}`,
          },
          { icon: Phone, label: s.phone },
          { icon: Mail, label: s.email },
          { icon: MapPin, label: `${s.city}, ${s.country}` },
        ]}
        actions={
          <>
            <IdCardDialog
              data={{
                id: s.id,
                name: s.name,
                programme: course.name,
                batch: batch.code,
                validTill: batch.end.split(" ").slice(1).join(" "),
                emergencyPhone: guardian?.phone ?? s.phone,
              }}
            />
            <Button variant="outline">
              <MessageSquare /> Message
            </Button>
            <Button>
              <Pencil /> Edit
            </Button>
          </>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Attendance"
          value={s.attendance ? `${s.attendance}%` : "—"}
          icon={CalendarCheck}
          tone={s.attendance && s.attendance < 75 ? "danger" : "success"}
          hint={
            s.attendance && s.attendance < 75
              ? "below 75% limit"
              : "last 30 days"
          }
        />
        <StatCard
          label="Units passed"
          value={`${results.filter((r) => r.grade !== "Refer" && r.published).length} / ${course.units.length}`}
          icon={Award}
          tone="ocean"
        />
        <StatCard
          label="Fees paid"
          value={money(fee.paid)}
          icon={CreditCard}
          hint={`of ${money(fee.total)}`}
        />
        <StatCard
          label="Balance"
          value={money(fee.balance)}
          icon={CreditCard}
          tone={fee.balance ? "warning" : "success"}
        />
      </div>

      <Tabs defaultValue="overview">
        <div className="mb-4 overflow-x-auto overflow-y-hidden p-0.5">
          <TabsList>
            {[
              "overview",
              "timeline",
              "enrolments",
              "attendance",
              "results",
              "fees",
              "documents",
              "guardians",
              "notes",
            ].map((t) => (
              <TabsTrigger key={t} value={t} className="px-3 capitalize">
                {t}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        <TabsContent value="overview">
          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardContent>
                <SectionTitle title="Personal details" />
                <InfoList
                  items={[
                    { label: "Full name", value: s.name },
                    { label: "Father's name", value: s.fatherName },
                    { label: "Gender", value: s.gender },
                    { label: "Date of birth", value: s.dob },
                    {
                      label: "CNIC / B-Form",
                      value: <span className="font-mono">{s.cnic}</span>,
                    },
                    { label: "Phone", value: s.phone },
                    { label: "Email", value: s.email },
                    {
                      label: "Address",
                      value: `${s.address}, ${s.city}, ${s.country}`,
                    },
                  ]}
                />
              </CardContent>
            </Card>
            <Card>
              <CardContent>
                <SectionTitle title="Programme" />
                <InfoList
                  columns={1}
                  items={[
                    {
                      label: "Qualification",
                      value: `${programme.name} (Level ${programme.level})`,
                    },
                    { label: "Equivalent to", value: programme.equivalent },
                    {
                      label: "Batch",
                      value: (
                        <Link
                          className="text-ocean-500 hover:underline dark:text-wave-400"
                          href={`/admin/batches/${batch.id}`}
                        >
                          {batch.code}
                        </Link>
                      ),
                    },
                    { label: "Study mode", value: batch.mode },
                    { label: "Room", value: roomById(batch.roomId).name },
                    {
                      label: "Trainer",
                      value:
                        batch.trainerIds
                          .map((t) => trainerById(t)?.name)
                          .join(", ") || "Not assigned",
                    },
                    { label: "Dates", value: `${batch.start} – ${batch.end}` },
                  ]}
                />
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="timeline">
          <Card>
            <CardContent>
              <SectionTitle
                title="Timeline"
                description="Every enrolment, payment, attendance alert, result and note."
              />
              <ol className="relative ml-3 border-l">
                {timeline.map((e, i) => (
                  <li key={i} className="mb-6 ml-6 last:mb-0">
                    <span
                      className={cn(
                        "absolute -left-[7px] mt-1 size-3.5 rounded-full ring-4 ring-card",
                        timelineStyle[e.type],
                      )}
                    />
                    <p className="text-sm font-medium">{e.title}</p>
                    <p className="text-sm text-muted-foreground">{e.detail}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {e.date}
                    </p>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="enrolments">
          <Card className="gap-0 py-0">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead>Enrolment</TableHead>
                  <TableHead>Course</TableHead>
                  <TableHead>Batch</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Fee</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {studentEnrolments.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell className="font-mono text-xs">{e.id}</TableCell>
                    <TableCell>{course.name}</TableCell>
                    <TableCell>{batch.code}</TableCell>
                    <TableCell>{e.date}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(e.invoiceTotal - e.discount)}
                      {e.discount > 0 && (
                        <p className="text-xs text-success">
                          −{formatMoney(e.discount)} scholarship
                        </p>
                      )}
                    </TableCell>
                    <TableCell>
                      <StatusBadge
                        status={e.status}
                        tone={
                          e.status === "Pending payment" ? "warning" : undefined
                        }
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <div className="border-t p-3">
              <Button
                variant="ghost"
                size="sm"
                nativeButton={false}
                render={<Link href="/admin/enrolments/new" />}
              >
                <UserPlus /> Enrol in another course
              </Button>
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="attendance">
          <div className="grid gap-4 lg:grid-cols-3">
            <Card>
              <CardContent>
                <SectionTitle title="Summary" description="Last 12 sessions" />
                <p className="text-3xl font-semibold tabular-nums">
                  {s.attendance ? `${s.attendance}%` : "—"}
                </p>
                <Progress value={s.attendance} className="mt-3" />
                <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
                  {Object.entries(counts).map(([k, v]) => (
                    <div key={k} className="rounded-lg bg-muted/50 p-3">
                      <dt className="text-xs text-muted-foreground">{k}</dt>
                      <dd className="text-lg font-semibold tabular-nums">
                        {v}
                      </dd>
                    </div>
                  ))}
                </dl>
              </CardContent>
            </Card>
            <Card className="gap-0 py-0 lg:col-span-2">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Topic</TableHead>
                    <TableHead>Mark</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {attendance.length ? (
                    attendance.map((a) => (
                      <TableRow key={a.date}>
                        <TableCell className="text-muted-foreground">
                          {a.date}
                        </TableCell>
                        <TableCell>{a.topic}</TableCell>
                        <TableCell>
                          <StatusBadge status={a.mark} />
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell
                        colSpan={3}
                        className="h-24 text-center text-muted-foreground"
                      >
                        No classes attended yet.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="results">
          <Card className="gap-0 py-0">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead>Unit</TableHead>
                  <TableHead>Assessment</TableHead>
                  <TableHead className="text-right">Score</TableHead>
                  <TableHead>Grade</TableHead>
                  <TableHead>Visibility</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {results.length ? (
                  results.map((r) => (
                    <TableRow key={r.unit}>
                      <TableCell className="font-medium">{r.unit}</TableCell>
                      <TableCell className="text-muted-foreground">
                        {r.assessment}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {r.score}%
                      </TableCell>
                      <TableCell>
                        <StatusBadge
                          status={r.grade}
                          tone={gradeTone[r.grade]}
                        />
                      </TableCell>
                      <TableCell>
                        <StatusBadge
                          status={
                            r.published ? "Published" : "Awaiting approval"
                          }
                          tone={r.published ? "success" : "warning"}
                        />
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="h-24 text-center text-muted-foreground"
                    >
                      No results yet.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        <TabsContent value="fees">
          <Card className="gap-0 py-0">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b p-4 text-sm">
              <span>
                Total{" "}
                <span className="ml-1 font-semibold tabular-nums">
                  {money(fee.total)}
                </span>
              </span>
              <span>
                Paid{" "}
                <span className="ml-1 font-semibold text-success tabular-nums">
                  {money(fee.paid)}
                </span>
              </span>
              <span>
                Balance{" "}
                <span
                  className={cn(
                    "ml-1 font-semibold tabular-nums",
                    fee.balance && "text-destructive",
                  )}
                >
                  {money(fee.balance)}
                </span>
              </span>
              {studentInvoices[0] && (
                <Button
                  size="sm"
                  className="ml-auto"
                  nativeButton={false}
                  render={
                    <Link
                      href={`/admin/finance/invoices/${studentInvoices[0].id}`}
                    />
                  }
                >
                  <CreditCard /> Open invoice
                </Button>
              )}
            </div>
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead>Instalment</TableHead>
                  <TableHead>Due</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead className="text-right">Paid</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Receipt</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {fees.map((f) => (
                  <TableRow key={`${f.invoiceId}-${f.seq}`}>
                    <TableCell className="font-medium">{f.label}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDate(f.due)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {money(f.amount + f.lateFee)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {money(f.paid)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={f.status} />
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {f.receipt ? (
                        <Link
                          href={`/admin/finance/payments/${f.receipt.id}`}
                          className="hover:text-ocean-500 dark:hover:text-wave-400"
                        >
                          {f.receipt.receipt}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        <TabsContent value="documents">
          <Card>
            <CardContent>
              <SectionTitle
                title="Documents"
                description="Checked by the front desk during admission."
              />
              <ul className="grid gap-3 sm:grid-cols-2">
                {s.documents.map((d) => {
                  const Icon =
                    d.status === "Verified"
                      ? FileCheck2
                      : d.status === "Pending"
                        ? FileClock
                        : FileX2
                  return (
                    <li
                      key={d.name}
                      className="flex items-center gap-3 rounded-lg border p-3"
                    >
                      <Icon
                        className={cn(
                          "size-5",
                          d.status === "Verified"
                            ? "text-success"
                            : d.status === "Pending"
                              ? "text-warning"
                              : "text-destructive",
                        )}
                      />
                      <span className="flex-1 text-sm font-medium">
                        {d.name}
                      </span>
                      <StatusBadge
                        status={d.status}
                        tone={
                          d.status === "Verified"
                            ? "success"
                            : d.status === "Pending"
                              ? "warning"
                              : "danger"
                        }
                      />
                      <Button variant="ghost" size="sm">
                        {d.status === "Missing" ? "Upload" : "View"}
                      </Button>
                    </li>
                  )
                })}
              </ul>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="guardians">
          <Card>
            <CardContent>
              <SectionTitle
                title="Guardian"
                description="Receives attendance and fee alerts."
              />
              {guardian && (
                <InfoList
                  columns={3}
                  items={[
                    { label: "Name", value: guardian.name },
                    { label: "Relation", value: guardian.relation },
                    { label: "Phone", value: guardian.phone },
                    { label: "Email", value: guardian.email },
                    {
                      label: "Parent portal",
                      value: (
                        <StatusBadge
                          status={
                            guardian.portalAccess ? "Active" : "No access"
                          }
                          tone={guardian.portalAccess ? "success" : "neutral"}
                        />
                      ),
                    },
                  ]}
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notes">
          <Card>
            <CardContent>
              <NotesPanel
                initial={[
                  {
                    author: "Mehwish Akram",
                    date: batch.start,
                    text: "Documents received at admission; equivalence letter to follow.",
                  },
                  ...(fee.status === "Overdue"
                    ? [
                        {
                          author: "Imran Butt",
                          date: "20 Oct 2026",
                          text: "Called guardian about overdue instalment; promised payment by month end.",
                        },
                      ]
                    : []),
                ]}
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </>
  )
}

// The record is read from the URL, so it streams in behind a skeleton and
// client navigation to this page stays instant.
export default function StudentProfilePage({
  params,
}: PageProps<"/[tenant]/admin/students/[id]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <StudentProfilePageContent params={params} />
    </Suspense>
  )
}
