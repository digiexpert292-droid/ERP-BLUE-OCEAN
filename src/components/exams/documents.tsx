import { formatDate } from "@/lib/time"
import type { Transcript } from "@/server/modules/exams/transcripts"
import { cn } from "@/lib/utils"
import { Letterhead } from "@/components/exams/letterhead"

// Transcript and result card (server-rendered); tones and the certificate live in exam-ui.

export * from "@/components/exams/exam-ui"

/**
 * Transcript (every unit with credits) or result card (published results of the
 * current term with attendance). Print with `.print-area`.
 */
export function TranscriptView({
  transcript: t,
  kind,
}: {
  transcript: Transcript
  kind: "transcript" | "result-card"
}) {
  const s = t.student
  const results = t.results
  const award = t.award
  const rows =
    kind === "transcript"
      ? t.units.map((unit, k) => ({
          unit,
          unitNo: k + 1,
          r: results.find((x) => x.unit === unit),
        }))
      : results.map((r) => ({ unit: r.unit, unitNo: r.unitNo, r }))

  return (
    <div className="transcript mx-auto w-full max-w-3xl overflow-hidden rounded-xl bg-white text-sm text-navy-900 shadow-sm ring-1 ring-black/10">
      <Letterhead
        title={kind === "transcript" ? "Academic transcript" : "Result card"}
        sub={s.studentNo}
      />
      <div className="grid gap-x-6 gap-y-3 p-5 sm:grid-cols-3">
        {[
          ["Student", s.name],
          ["Father's name", s.fatherName],
          ["Student ID", s.studentNo],
          ["Programme", t.programme],
          ["Course", t.course],
          ["Batch", t.batch],
        ].map(([label, value]) => (
          <div key={label} className="min-w-0">
            <p className="text-xs text-gray-500">{label}</p>
            <p className="font-medium">{value}</p>
          </div>
        ))}
      </div>
      <table className="w-full border-t text-sm">
        <thead className="bg-gray-50 text-xs text-gray-500">
          <tr>
            <th className="px-5 py-2 text-left font-medium">Unit</th>
            <th className="px-3 py-2 text-right font-medium">Credits</th>
            <th className="px-3 py-2 text-right font-medium">Score</th>
            <th className="px-5 py-2 text-left font-medium">Grade</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ unit, unitNo, r }) => (
            <tr key={unit} className="border-t">
              <td className="px-5 py-2">
                <span className="text-gray-400">{unitNo}.</span> {unit}
              </td>
              <td className="px-3 py-2 text-right tabular-nums">
                {r ? r.credits : "—"}
              </td>
              <td className="px-3 py-2 text-right tabular-nums">
                {r ? `${r.score}%` : "—"}
              </td>
              <td
                className={cn(
                  "px-5 py-2 font-medium",
                  r && !r.passing && "text-red-600",
                  !r && "font-normal text-gray-400",
                )}
              >
                {r ? r.grade : "In progress"}
              </td>
            </tr>
          ))}
          {!rows.length && (
            <tr className="border-t">
              <td colSpan={4} className="px-5 py-4 text-center text-gray-500">
                No results published yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>
      <div className="grid gap-4 border-t p-5 sm:grid-cols-[1fr_auto] sm:items-end">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-xs sm:grid-cols-4">
          <div>
            <dt className="text-gray-500">Credits earned</dt>
            <dd className="font-semibold">
              {award.creditsEarned} / {t.totalCredits}
            </dd>
          </div>
          <div>
            <dt className="text-gray-500">Average</dt>
            <dd className="font-semibold">
              {award.average !== null ? `${award.average}%` : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-gray-500">
              {kind === "transcript" ? "Overall award" : "Attendance"}
            </dt>
            <dd className="font-semibold">
              {kind === "transcript"
                ? (award.award ?? "Not yet complete")
                : t.attendance !== null
                  ? `${t.attendance}%`
                  : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-gray-500">Issued</dt>
            <dd className="font-semibold">{formatDate(t.issued)}</dd>
          </div>
        </dl>
        <div className="text-center text-xs">
          <div className="mb-1 h-8 w-40 border-b border-gray-300" />
          <p className="text-gray-500">Controller of Examinations</p>
        </div>
      </div>
      <p className="border-t px-5 py-2 text-[10px] text-gray-400">
        Grades:{" "}
        {[...t.rules]
          .sort((a, b) => b.min - a.min)
          .map((g) => `${g.grade} ${g.min}+`)
          .join(", ")}
        . Unofficial unless signed and stamped.
      </p>
    </div>
  )
}
