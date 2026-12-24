import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Palette,
  Send,
  QrCode,
  ExternalLink,
  Users,
  CopyCheck,
  CheckCircle2,
  KeyRound,
  MessageSquareText,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { SyncSheetButton } from "@/components/exams/sync-button";
import { ExamActions } from "@/components/exams/exam-actions";
import { formatIST } from "@/lib/utils";

export const metadata = { title: "Exam Workspace" };

export default async function ExamDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const exam = await prisma.exam.findUnique({
    where: { id },
    include: {
      emailAccount: { select: { label: true, fromEmail: true } },
      registrations: {
        orderBy: { sheetRowIndex: "desc" },
        take: 100,
      },
    },
  });

  if (!exam) notFound();

  const [validCount, dupCount, sentCount, presentCount] = await Promise.all([
    prisma.studentRegistration.count({ where: { examId: id, isDuplicate: false } }),
    prisma.studentRegistration.count({ where: { examId: id, isDuplicate: true } }),
    prisma.studentRegistration.count({ where: { examId: id, htEmailStatus: "SENT" } }),
    prisma.studentRegistration.count({ where: { examId: id, gateAttendance: "PRESENT" } }),
  ]);

  return (
    <div className="space-y-6">
      {/* Header Action Card */}
      <Card>
        <CardContent className="p-6 space-y-5">
          {/* Top Row: Badges + Title/Details on Left, Deactivate/Delete on Right */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-2 min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant={
                    exam.status === "ACTIVE"
                      ? "success"
                      : exam.status === "ARCHIVED"
                      ? "warning"
                      : "outline"
                  }
                >
                  {exam.status === "ARCHIVED" ? "DEACTIVATED" : exam.status}
                </Badge>
                <Badge variant="gold">Format: {exam.hallTicketFormat}</Badge>
                <Badge variant={exam.includeQrCode ? "info" : "outline"}>
                  QR: {exam.includeQrCode ? "ON" : "OFF"}
                </Badge>
                <span className="font-code text-xs text-slate-600 bg-canvas border border-[#E5E7EB] px-2 py-0.5 rounded whitespace-nowrap">
                  {exam.regFormatPattern}
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-gold-dark bg-gold-soft border border-gold-border px-2 py-0.5 rounded whitespace-nowrap">
                  <KeyRound className="h-3 w-3 shrink-0" />
                  Gate PIN: <strong className="font-code">{exam.gatePin}</strong>
                </span>
              </div>

              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-navy leading-tight">
                {exam.title}
              </h2>

              <p className="text-sm text-slate-600">
                {exam.campus} &middot; {formatIST(exam.examDate)} &middot;{" "}
                {exam.reportingTime || "Time TBA"} &middot; Sender:{" "}
                <span className="font-medium text-navy">
                  {exam.emailAccount?.fromEmail || "Unassigned"}
                </span>
              </p>

              <div className="flex flex-wrap items-center gap-4 text-xs pt-0.5">
                {exam.googleSheetUrl && (
                  <a
                    href={exam.googleSheetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-status-info hover:underline"
                  >
                    Open Google Sheet <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                {exam.googleFormUrl && (
                  <a
                    href={exam.googleFormUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-status-info hover:underline"
                  >
                    Open Google Form <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                <span className="text-slate-500">
                  Last Sync: {formatIST(exam.lastSyncedAt, { hour: "2-digit", minute: "2-digit" })}
                </span>
              </div>
            </div>

            <div className="shrink-0">
              <ExamActions
                examId={exam.id}
                examTitle={exam.title}
                status={exam.status}
                registrationCount={validCount + dupCount}
                variant="compact"
              />
            </div>
          </div>

          {/* Bottom Toolbar: Primary Workflow Actions */}
          <div className="flex flex-wrap items-center gap-2.5 pt-4 border-t border-[#E5E7EB]">
            <SyncSheetButton examId={exam.id} disabled={!exam.spreadsheetId} />
            <Button asChild variant="outline">
              <Link href={`/exams/${exam.id}/template`}>
                <Palette className="h-4 w-4 text-gold-dark" />
                Template Studio
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href={`/exams/${exam.id}/messages`}>
                <MessageSquareText className="h-4 w-4 text-gold-dark" />
                Messages &amp; Previews
              </Link>
            </Button>
            <Button asChild variant="gold" className="sm:ml-auto">
              <Link href={`/exams/${exam.id}/dispatch`}>
                <Send className="h-4 w-4" />
                Send Hall Tickets
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {!exam.templateAssetUrl && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-xl border-2 border-dashed border-gold bg-gold-soft/70 px-5 py-4">
          <div className="space-y-0.5">
            <div className="text-sm font-bold text-navy">
              No custom Hall Ticket template uploaded yet
            </div>
            <p className="text-xs text-slate-700">
              Upload your exam&apos;s blank PDF/PNG template (e.g., DISHA SSLC or PUC Hall Ticket) and snap all candidate fields onto it in one click.
            </p>
          </div>
          <Button asChild variant="gold" size="sm" className="shrink-0">
            <Link href={`/exams/${exam.id}/template`}>
              <Palette className="h-4 w-4" />
              Upload Hall Ticket Template
            </Link>
          </Button>
        </div>
      )}

      {/* Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Valid Students", value: validCount, icon: Users },
          { label: "Duplicates Skipped", value: dupCount, icon: CopyCheck },
          { label: "Hall Tickets Emailed", value: sentCount, icon: CheckCircle2 },
          { label: "Gate Check-Ins", value: presentCount, icon: QrCode },
        ].map((m) => (
          <Card key={m.label}>
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {m.label}
                </p>
                <p className="font-serif text-3xl font-bold text-navy mt-1 tabular-nums">
                  {m.value}
                </p>
              </div>
              <m.icon className="h-6 w-6 text-gold-dark" />
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Registrations Table */}
      <Card>
        <CardHeader>
          <CardTitle>Synced Registrations</CardTitle>
          <CardDescription>
            Showing latest {exam.registrations.length} rows synced from{" "}
            <code>{exam.sheetTabName}</code>. Composite deduplication protects against repeat submissions while keeping siblings safe.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {exam.registrations.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#D1D5DB] bg-canvas/70 p-8 text-center text-sm text-slate-500">
              No registrations synced yet. Share the Google Sheet with your Service Account bot and click <strong>Sync Sheet Now</strong>.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-[#E5E7EB]">
              <table className="w-full text-xs">
                <thead className="bg-navy text-white">
                  <tr>
                    <th className="px-3 py-2.5 text-left font-semibold">Row</th>
                    <th className="px-3 py-2.5 text-left font-semibold">Hall Ticket No</th>
                    <th className="px-3 py-2.5 text-left font-semibold">Student Name</th>
                    <th className="px-3 py-2.5 text-left font-semibold">Phone / Email</th>
                    <th className="px-3 py-2.5 text-left font-semibold">Stage 1 Confirm</th>
                    <th className="px-3 py-2.5 text-left font-semibold">Stage 2 HT</th>
                    <th className="px-3 py-2.5 text-left font-semibold">Gate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB] bg-white">
                  {exam.registrations.map((r) => (
                    <tr key={r.id} className={r.isDuplicate ? "bg-amber-50/40" : ""}>
                      <td className="px-3 py-2.5 font-code text-slate-500">
                        {r.sheetRowIndex}
                      </td>
                      <td className="px-3 py-2.5 font-code font-semibold text-navy whitespace-nowrap">
                        {r.isDuplicate ? (
                          <Badge variant="warning">REPEAT (Row {r.duplicateOfRow})</Badge>
                        ) : (
                          r.hallTicketNo
                        )}
                      </td>
                      <td className="px-3 py-2.5 font-medium text-navy">{r.fullName}</td>
                      <td className="px-3 py-2.5 text-slate-600">
                        <div className="font-code">{r.studentPhoneE164 || "—"}</div>
                        <div className="text-[11px]">{r.email || "—"}</div>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <div>E: {r.ackEmailStatus || "—"}</div>
                        <div>WA: {r.ackWaStatus || "—"}</div>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <div>E: {r.htEmailStatus || "—"}</div>
                        <div>WA: {r.htStudentWaStatus || "—"}</div>
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge
                          variant={r.gateAttendance === "PRESENT" ? "success" : "outline"}
                        >
                          {r.gateAttendance}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
