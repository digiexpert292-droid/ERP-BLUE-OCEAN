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
  FileText,
  FileX2,
  GraduationCap,
  Mail,
  MapPin,
  KeyRound,
  Phone,
  UserPlus,
  ArrowRight,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { UrlTabs } from "@/components/shared/url-tabs"
import { TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { EmptyState } from "@/components/shared/empty-state"
import { InfoList, SectionTitle } from "@/components/shared/info-list"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { ProfileHeader } from "@/components/shared/profile-header"
import { StatCard } from "@/components/shared/stat-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { IdCardDialog } from "@/components/people/id-card-dialog"
import {
  EditStudentButton,
  StudentLoginButton,
  StudentNotes,
} from "@/components/people/student-profile-actions"
import { StudentGuardians } from "@/components/people/student-guardians"
import { MissingInvoices } from "@/components/finance/missing-invoices"
import { StudentFeesView } from "@/components/finance/student-fees-view"
import { formatMoney } from "@/lib/format"
import { nextStep } from "@/lib/student-stage"
import { cn } from "@/lib/utils"
import { canAdminDelete } from "@/server/actions/admin-delete"
import { getContext } from "@/server/context/context"
import { DeleteButton } from "@/components/shared/delete-button"
import { deleteStudent } from "@/server/modules/students/actions"
import { canDo } from "@/server/guards/guards"
import { canReadFees } from "@/server/modules/fees/access"
import { studentFees } from "@/server/modules/fees/stats"
import { uninvoicedEnrolments } from "@/server/modules/enrolments/enrolments"
import { linkChoices } from "@/server/modules/guardians/guardians"
import { studentAttendance } from "@/server/modules/schedule/attendance-stats"
import { studentResults } from "@/server/modules/exams/transcripts"
import { StudentResultsTable } from "@/components/exams/student-results-table"
import {
  getStudent,
  type TimelineEvent,
} from "@/server/modules/students/profile"

export const metadata: Metadata = { title: "Student" }

const timelineStyle: Record<TimelineEvent["type"], string> = {
  enrolment: "bg-navy-700 text-white",
  joined: "bg-ocean-500 text-white",
  note: "bg-muted-foreground text-white",
  document: "bg-wave-400 text-navy-950",
}

const documentIcon = {
  Verified: FileCheck2,
  Pending: FileClock,
  Rejected: FileX2,
}

const profileTabs = [
  "overview",
  "timeline",
  "enrolments",
  "attendance",
  "results",
  "fees",
  "documents",
  "guardians",
  "notes",
] as const

async function StudentProfilePageContent({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const ctx = await getContext()
  const [s, { guardians: guardianChoices }] = await Promise.all([
    getStudent(ctx, id),
    linkChoices(ctx),
  ])
  if (!s) notFound()
  const attendance = (await canDo(ctx, "attendance", "view"))
    ? await studentAttendance(ctx, s.id)
    : null
  const rate = attendance?.rate ?? null
  const results = (await canDo(ctx, "exams", "view"))
    ? await studentResults(ctx, s.id)
    : []
  // Fees only for viewers who may read every student's fees.
  const fees = (await canReadFees(ctx)) ? await studentFees(ctx, s.id) : null
  const missingInvoices =
    fees && (await canDo(ctx, "fees", "full"))
      ? await uninvoicedEnrolments(ctx, s.id)
      : []
  const canEdit = await canDo(ctx, "students", "full")
  const canDelete = await canAdminDelete(ctx, "students")

  const current = s.current
  const guardian = s.guardians[0]

  return (
    <>
      <ProfileHeader
        backHref="/admin/students"
        backLabel="Students"
        avatar
        title={s.name}
        subtitle={
          current ? `${s.studentNo} · ${current.course.name}` : s.studentNo
        }
        badges={<StatusBadge status={s.stage} />}
        meta={[
          ...(current
            ? [
                {
                  icon: GraduationCap,
                  label: `${current.batch.code} · ${current.batch.intake}`,
                },
              ]
            : []),
          { icon: Phone, label: s.phone },
          { icon: Mail, label: s.email },
          { icon: MapPin, label: s.city },
          {
            icon: KeyRound,
            label: `Portal login: ${s.login ? s.login.status.toLowerCase() : "none"}`,
          },
        ]}
        actions={
          <>
            <IdCardDialog
              data={{
                id: s.studentNo,
                name: s.name,
                programme: current?.course.name ?? "—",
                batch: current?.batch.code ?? "—",
                validTill:
                  current?.batch.end.split(" ").slice(1).join(" ") ?? "—",
                emergencyPhone: guardian?.phone ?? s.phone,
              }}
            />
            {canEdit && (
              <StudentLoginButton
                studentId={s.id}
                status={s.login?.status ?? null}
              />
            )}
            {canDelete && (
              <DeleteButton
                what="student"
                name={s.name}
                remove={deleteStudent.bind(null, { id: s.id })}
                after="/admin/students"
              />
            )}
            <EditStudentButton
              student={{
                id: s.id,
                name: s.name,
                fatherName: s.fatherName,
                gender: s.gender,
                dob: s.dob,
                cnic: s.cnic,
                phone: s.phone,
                email: s.email,
                address: s.address,
                city: s.city,
                country: s.country,
                status: s.status,
              }}
            />
          </>
        }
      />

      {nextStep[s.stage] && (
        <div className="mb-6 flex flex-col gap-3 rounded-xl border border-ocean-500/25 bg-ocean-500/5 px-4 py-3 sm:flex-row sm:items-center">
          <div className="flex-1">
            <p className="text-sm font-semibold">Next step</p>
            <p className="text-sm text-muted-foreground">{nextStep[s.stage]}</p>
          </div>
          {s.stage === "Not enrolled" && canEdit && (
            <Button
              nativeButton={false}
              render={<Link href={`/admin/enrolments/new?student=${s.id}`} />}
            >
              <UserPlus /> Enrol in a batch
            </Button>
          )}
          {s.stage === "Awaiting payment" && fees && (
            <Button
              variant="outline"
              nativeButton={false}
              render={
                <Link href={`/admin/students/${s.id}?tab=fees#profile-tabs`} />
              }
            >
              Go to fees <ArrowRight />
            </Button>
          )}
        </div>
      )}

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Attendance"
          value={rate === null ? "—" : `${rate}%`}
          icon={CalendarCheck}
          tone={rate !== null && rate < 75 ? "danger" : "success"}
          hint={
            rate === null
              ? "Shown once attendance is recorded"
              : rate < 75
                ? "below 75% limit"
                : "since enrolment"
          }
        />
        <StatCard
          label="Units passed"
          value={
            current?.course.units
              ? `${results.filter((r) => r.published && r.passing && r.course === current.course.name).length} / ${current.course.units}`
              : "—"
          }
          icon={Award}
          tone="ocean"
        />
        <StatCard
          label="Fees paid"
          value={
            fees?.invoices.length ? formatMoney(fees.paid, fees.currency) : "—"
          }
          icon={CreditCard}
          hint={
            !fees
              ? "No fee access"
              : fees.invoices.length
                ? `of ${formatMoney(fees.total, fees.currency)}`
                : "No invoice yet"
          }
        />
        <StatCard
          label="Balance"
          value={
            fees?.invoices.length
              ? formatMoney(fees.balance, fees.currency)
              : "—"
          }
          icon={CreditCard}
          tone={fees?.status === "Overdue" ? "danger" : undefined}
          hint={
            fees?.status === "Overdue" ? "an instalment is overdue" : undefined
          }
        />
      </div>

      <UrlTabs id="profile-tabs" values={profileTabs} className="scroll-mt-20">
        <div className="mb-4 overflow-x-auto overflow-y-hidden p-0.5">
          <TabsList>
            {profileTabs.map((t) => (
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
                    { label: "Date of birth", value: s.dobLabel },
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
                    { label: "Added on", value: s.joined },
                  ]}
                />
              </CardContent>
            </Card>
            <Card>
              <CardContent>
                <SectionTitle title="Programme" />
                {current ? (
                  <InfoList
                    columns={1}
                    items={[
                      {
                        label: "Qualification",
                        value: `${current.course.programme.name} (Level ${current.course.programme.level})`,
                      },
                      {
                        label: "Equivalent to",
                        value: current.course.programme.equivalent || "—",
                      },
                      {
                        label: "Batch",
                        value: (
                          <Link
                            className="text-ocean-500 hover:underline dark:text-wave-400"
                            href={`/admin/batches/${current.batch.id}`}
                          >
                            {current.batch.code}
                          </Link>
                        ),
                      },
                      { label: "Study mode", value: current.batch.mode },
                      { label: "Room", value: current.batch.room },
                      {
                        label: "Trainer",
                        value: current.batch.trainers || "Not assigned",
                      },
                      {
                        label: "Dates",
                        value: `${current.batch.start} – ${current.batch.end}`,
                      },
                    ]}
                  />
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Not enrolled in a batch yet.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="timeline">
          <Card>
            <CardContent>
              <SectionTitle
                title="Timeline"
                description="Enrolments, documents and notes, newest first."
              />
              <ol className="relative ml-3 border-l">
                {s.timeline.map((e, i) => (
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
                  <TableHead>Course</TableHead>
                  <TableHead>Batch</TableHead>
                  <TableHead>Intake</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {s.enrolments.length ? (
                  s.enrolments.map((e) => (
                    <TableRow key={e.id}>
                      <TableCell>{e.course.name}</TableCell>
                      <TableCell>
                        <Link
                          href={`/admin/batches/${e.batch.id}`}
                          className="font-medium hover:text-ocean-500 dark:hover:text-wave-400"
                        >
                          {e.batch.code}
                        </Link>
                      </TableCell>
                      <TableCell>{e.batch.intake}</TableCell>
                      <TableCell>{e.date}</TableCell>
                      <TableCell>
                        <StatusBadge
                          status={e.status}
                          tone={
                            e.status === "Awaiting payment"
                              ? "warning"
                              : undefined
                          }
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
                      Not enrolled yet.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
            <div className="border-t p-3">
              <Button
                variant="ghost"
                size="sm"
                nativeButton={false}
                render={<Link href={`/admin/enrolments/new?student=${s.id}`} />}
              >
                <UserPlus /> Enrol in a course
              </Button>
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="attendance">
          {attendance && attendance.rows.length ? (
            <div className="grid gap-4 lg:grid-cols-3">
              <Card>
                <CardContent>
                  <SectionTitle title="Summary" description="Since enrolment" />
                  <p className="text-3xl font-semibold tabular-nums">
                    {rate === null ? "—" : `${rate}%`}
                  </p>
                  <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
                    {Object.entries(attendance.counts).map(([k, v]) => (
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
                      <TableHead>Class</TableHead>
                      <TableHead>Mark</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {attendance.rows.map((a) => (
                      <TableRow key={`${a.date}-${a.time}`}>
                        <TableCell className="text-muted-foreground">
                          {a.date} {a.time}
                        </TableCell>
                        <TableCell className="whitespace-normal">
                          {a.topic || "Class"}
                          <span className="block text-xs text-muted-foreground">
                            {a.online ? "Online" : "In person"}
                            {a.room && ` · ${a.room}`}
                          </span>
                          {a.notes && (
                            <span className="mt-1 block text-xs whitespace-pre-line">
                              {a.notes}
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={a.mark} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Card>
            </div>
          ) : (
            <EmptyState
              icon={CalendarCheck}
              title="No attendance yet"
              description="Marks appear here once trainers take attendance in class."
            />
          )}
        </TabsContent>

        <TabsContent value="results">
          {results.length ? (
            <StudentResultsTable results={results} />
          ) : (
            <EmptyState
              icon={Award}
              title="No results yet"
              description="Unit results appear here once they are published."
            />
          )}
        </TabsContent>

        <TabsContent value="fees">
          {fees ? (
            <div className="grid gap-4">
              <MissingInvoices enrolments={missingInvoices} />
              <StudentFeesView fees={fees} linkInvoices />
            </div>
          ) : (
            <EmptyState
              icon={CreditCard}
              title="Fees are hidden"
              description="Your role does not include fee access."
            />
          )}
        </TabsContent>

        <TabsContent value="documents">
          {s.documents.length ? (
            <Card>
              <CardContent>
                <SectionTitle
                  title="Documents"
                  description="Checked by the front desk during admission."
                />
                <ul className="grid gap-3 sm:grid-cols-2">
                  {s.documents.map((d) => {
                    const Icon =
                      documentIcon[d.status as keyof typeof documentIcon] ??
                      FileText
                    return (
                      <li
                        key={d.id}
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
                          {d.title}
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
                      </li>
                    )
                  })}
                </ul>
              </CardContent>
            </Card>
          ) : (
            <EmptyState
              icon={FileText}
              title="No documents yet"
              description="CNIC, certificates and photos appear here once uploaded."
            />
          )}
        </TabsContent>

        <TabsContent value="guardians">
          <StudentGuardians
            studentId={s.id}
            guardians={s.guardians}
            choices={guardianChoices}
          />
        </TabsContent>

        <TabsContent value="notes">
          <Card>
            <CardContent>
              <StudentNotes studentId={s.id} initial={s.notes} />
            </CardContent>
          </Card>
        </TabsContent>
      </UrlTabs>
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
