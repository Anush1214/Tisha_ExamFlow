"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Send,
  Play,
  Pause,
  RotateCcw,
  Search,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ExternalLink,
  FlaskConical,
  X,
  Eye,
  FileText,
  Image as ImageIcon,
  QrCode,
  MessageSquareText,
} from "lucide-react";
import {
  EmailCardPreview,
  WhatsAppBubblePreview,
} from "@/components/messages/message-previews";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export interface DispatchRow {
  id: string;
  sheetRowIndex: number;
  hallTicketNo: string | null;
  fullName: string;
  email: string | null;
  studentPhoneE164: string | null;
  parentPhoneE164: string | null;
  isDuplicate: boolean;
  duplicateOfRow: number | null;
  ackEmailStatus: string | null;
  ackWaStatus: string | null;
  pdfPublicUrl: string | null;
  htEmailStatus: string | null;
  htStudentWaStatus: string | null;
  htParentWaStatus: string | null;
}

export interface DispatchJobDTO {
  id: string;
  status: string;
  totalCount: number;
  processedCount: number;
  successCount: number;
  failedCount: number;
}

interface EstimateResult {
  totalStudents: number;
  emailCount: number;
  studentWaCount: number;
  parentWaCount: number;
  skippedSameParent: number;
}

export function DispatchCenter({
  examId,
  examTitle,
  examDateLabel,
  reportingTime,
  venue,
  helpline,
  initialFormat,
  initialIncludeQr,
  hallTicketEmailSubject,
  hallTicketEmailBody,
  waHallTicketPreview,
  initialRows,
  initialJob,
}: {
  examId: string;
  examTitle: string;
  examDateLabel: string;
  reportingTime: string;
  venue: string;
  helpline: string;
  initialFormat: "PDF" | "IMAGE";
  initialIncludeQr: boolean;
  hallTicketEmailSubject: string;
  hallTicketEmailBody: string;
  waHallTicketPreview: string;
  initialRows: DispatchRow[];
  initialJob: DispatchJobDTO | null;
}) {
  const router = useRouter();
  const [filter, setFilter] = React.useState<"ALL" | "PENDING" | "DUP" | "SENT" | "FAILED">("ALL");
  const [query, setQuery] = React.useState("");
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());

  const [hallTicketFormat, setHallTicketFormat] = React.useState<"PDF" | "IMAGE">(initialFormat);
  const [includeQrCode, setIncludeQrCode] = React.useState<boolean>(initialIncludeQr);
  const [savingFormat, setSavingFormat] = React.useState(false);
  const [showPreviews, setShowPreviews] = React.useState(false);

  const [emailCh, setEmailCh] = React.useState(true);
  const [studentWaCh, setStudentWaCh] = React.useState(true);
  const [parentWaCh, setParentWaCh] = React.useState(true);
  const [target, setTarget] = React.useState<"PENDING" | "SELECTED" | "FAILED">("PENDING");

  // Pre-select specific students when routed from the Exam Workspace checklist (?selected=id1,id2)
  React.useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const raw = params.get("selected");
      if (!raw) return;
      const validIds = new Set(initialRows.filter((r) => !r.isDuplicate).map((r) => r.id));
      const parsed = raw
        .split(",")
        .map((s) => s.trim())
        .filter((id) => validIds.has(id));
      if (parsed.length > 0) {
        setSelectedIds(new Set(parsed));
        setTarget("SELECTED");
      }
    } catch {
      // Ignore invalid query string
    }
  }, [initialRows]);

  const [activeJob, setActiveJob] = React.useState<DispatchJobDTO | null>(initialJob);
  const [runningLoop, setRunningLoop] = React.useState(false);
  const [dryRunning, setDryRunning] = React.useState(false);
  const [confirmModal, setConfirmModal] = React.useState<EstimateResult | null>(null);
  const [loadingEstimate, setLoadingEstimate] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const filteredRows = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return initialRows.filter((r) => {
      if (filter === "DUP" && !r.isDuplicate) return false;
      if (filter === "PENDING" && (r.isDuplicate || r.htEmailStatus === "SENT")) return false;
      if (filter === "SENT" && r.htEmailStatus !== "SENT" && r.htStudentWaStatus !== "SUBMITTED") {
        return false;
      }
      if (
        filter === "FAILED" &&
        !r.htEmailStatus?.startsWith("FAILED") &&
        !r.htStudentWaStatus?.startsWith("FAILED") &&
        !r.htParentWaStatus?.startsWith("FAILED")
      ) {
        return false;
      }
      if (!q) return true;
      return (
        r.fullName.toLowerCase().includes(q) ||
        (r.hallTicketNo ?? "").toLowerCase().includes(q) ||
        (r.email ?? "").toLowerCase().includes(q) ||
        (r.studentPhoneE164 ?? "").includes(q)
      );
    });
  }, [initialRows, filter, query]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const runBatchWorker = async (jobId: string) => {
    setRunningLoop(true);
    try {
      while (true) {
        const res = await fetch(`/api/dispatch-jobs/${jobId}/process`, {
          method: "POST",
        });
        const data = (await res.json().catch(() => ({}))) as {
          job?: DispatchJobDTO;
          remaining?: number;
          error?: string;
        };
        if (!res.ok || !data.job) {
          setFeedback({ type: "error", text: data.error || "Batch worker stopped." });
          break;
        }
        setActiveJob(data.job);
        router.refresh();
        if (
          data.remaining === 0 ||
          data.job.status === "COMPLETED" ||
          data.job.status === "PAUSED" ||
          data.job.status === "FAILED"
        ) {
          break;
        }
      }
    } finally {
      setRunningLoop(false);
    }
  };

  const openConfirmModal = async (overrideTarget?: "PENDING" | "SELECTED" | "FAILED") => {
    const useTarget = overrideTarget ?? target;
    setTarget(useTarget);
    setLoadingEstimate(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/exams/${examId}/dispatch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "ESTIMATE",
          target: useTarget,
          selectedIds: Array.from(selectedIds),
          channels: { email: emailCh, studentWa: studentWaCh, parentWa: parentWaCh },
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        estimate?: EstimateResult;
        error?: string;
      };
      if (!res.ok || !data.estimate) {
        setFeedback({ type: "error", text: data.error || "Unable to estimate counts." });
        return;
      }
      setConfirmModal(data.estimate);
    } finally {
      setLoadingEstimate(false);
    }
  };

  const confirmAndStartDispatch = async () => {
    setConfirmModal(null);
    setFeedback(null);
    const res = await fetch(`/api/exams/${examId}/dispatch`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "START",
        target,
        selectedIds: Array.from(selectedIds),
        channels: { email: emailCh, studentWa: studentWaCh, parentWa: parentWaCh },
      }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      job?: DispatchJobDTO;
      error?: string;
    };
    if (!res.ok || !data.job) {
      setFeedback({ type: "error", text: data.error || "Could not start dispatch." });
      return;
    }
    setActiveJob(data.job);
    void runBatchWorker(data.job.id);
  };

  const handleDryRun = async () => {
    const firstSelected = Array.from(selectedIds)[0];
    setDryRunning(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/exams/${examId}/dispatch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "DRY_RUN",
          dryRunRegistrationId: firstSelected,
          channels: { email: emailCh, studentWa: studentWaCh, parentWa: parentWaCh },
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        outcome?: {
          emailResult: string;
          studentWaResult: string;
          parentWaResult: string;
        };
      };
      if (!res.ok || !data.outcome) {
        setFeedback({ type: "error", text: data.error || "Dry run failed." });
        return;
      }
      setFeedback({
        type: "success",
        text: `Dry Run done — Email: ${data.outcome.emailResult}, Student WA: ${data.outcome.studentWaResult}, Parent WA: ${data.outcome.parentWaResult}.`,
      });
      router.refresh();
    } finally {
      setDryRunning(false);
    }
  };

  const togglePauseResume = async () => {
    if (!activeJob) return;
    if (activeJob.status === "RUNNING") {
      const res = await fetch(`/api/dispatch-jobs/${activeJob.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "PAUSED" }),
      });
      if (res.ok) {
        const d = (await res.json()) as { job: DispatchJobDTO };
        setActiveJob(d.job);
      }
    } else if (activeJob.status === "PAUSED" || activeJob.status === "QUEUED") {
      await fetch(`/api/dispatch-jobs/${activeJob.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "RUNNING" }),
      });
      void runBatchWorker(activeJob.id);
    }
  };

  const updateDeliveryPrefs = async (next: {
    hallTicketFormat?: "PDF" | "IMAGE";
    includeQrCode?: boolean;
  }) => {
    const newFormat = next.hallTicketFormat ?? hallTicketFormat;
    const newQr = next.includeQrCode ?? includeQrCode;
    setHallTicketFormat(newFormat);
    setIncludeQrCode(newQr);
    setSavingFormat(true);
    try {
      const res = await fetch(`/api/exams/${examId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hallTicketFormat: newFormat,
          includeQrCode: newQr,
        }),
      });
      if (!res.ok) {
        setFeedback({ type: "error", text: "Could not save format/QR setting." });
      }
    } finally {
      setSavingFormat(false);
    }
  };

  const progressPct =
    activeJob && activeJob.totalCount > 0
      ? Math.round((activeJob.processedCount / activeJob.totalCount) * 100)
      : 0;

  return (
    <div className="space-y-5">
      {/* Header Controls */}
      <Card>
        <CardHeader className="pb-3 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <Button asChild variant="outline" size="sm">
              <Link href={`/exams/${examId}`}>
                <ArrowLeft className="h-3.5 w-3.5" /> Back
              </Link>
            </Button>
            <div>
              <CardTitle>{examTitle} — Dispatch Center</CardTitle>
              <CardDescription>
                5 students/batch &middot; 1s throttle &middot; HTTP 200 <code>application/pdf</code> Android check &middot; idempotent guards.
              </CardDescription>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowPreviews((v) => !v)}
            >
              <Eye className="h-3.5 w-3.5 text-gold-dark" />
              {showPreviews ? "Hide Previews" : "Preview Ticket & Messages"}
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href={`/exams/${examId}/messages`}>
                <MessageSquareText className="h-3.5 w-3.5 text-gold-dark" />
                Edit Templates
              </Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDryRun}
              disabled={dryRunning}
            >
              {dryRunning ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FlaskConical className="h-3.5 w-3.5 text-gold-dark" />
              )}
              Dry Run (1 Test Student)
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => openConfirmModal("FAILED")}
              disabled={loadingEstimate}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Retry Failed Only
            </Button>
            <Button
              type="button"
              variant="gold"
              onClick={() => openConfirmModal()}
              disabled={loadingEstimate || (!emailCh && !studentWaCh && !parentWaCh)}
            >
              {loadingEstimate ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              Send Hall Tickets
            </Button>
          </div>
        </CardHeader>

        <CardContent className="flex flex-col gap-4 border-t border-[#E5E7EB] pt-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Format:
                </span>
                <div className="inline-flex rounded-md border border-[#D1D5DB] bg-white p-0.5">
                  <button
                    type="button"
                    disabled={savingFormat}
                    onClick={() => void updateDeliveryPrefs({ hallTicketFormat: "PDF" })}
                    className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-semibold ${
                      hallTicketFormat === "PDF"
                        ? "bg-navy text-white"
                        : "text-slate-600 hover:text-navy"
                    }`}
                  >
                    <FileText className="h-3 w-3" /> PDF
                  </button>
                  <button
                    type="button"
                    disabled={savingFormat}
                    onClick={() => void updateDeliveryPrefs({ hallTicketFormat: "IMAGE" })}
                    className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-semibold ${
                      hallTicketFormat === "IMAGE"
                        ? "bg-navy text-white"
                        : "text-slate-600 hover:text-navy"
                    }`}
                  >
                    <ImageIcon className="h-3 w-3" /> Image (PNG)
                  </button>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 rounded-md border border-[#D1D5DB] bg-white px-2.5 py-1 text-xs font-semibold text-navy cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeQrCode}
                  disabled={savingFormat}
                  onChange={(e) =>
                    void updateDeliveryPrefs({ includeQrCode: e.target.checked })
                  }
                />
                <QrCode className="h-3.5 w-3.5 text-gold-dark" />
                QR Code: {includeQrCode ? "ON" : "OFF"}
              </label>
            </div>

            <select
              className="h-9 rounded-md border border-[#D1D5DB] bg-white px-3 text-xs font-medium text-navy"
              value={target}
              onChange={(e) =>
                setTarget(e.target.value as "PENDING" | "SELECTED" | "FAILED")
              }
            >
              <option value="PENDING">Target: All Pending Eligible Students</option>
              <option value="SELECTED">
                Target: Selected Rows Only ({selectedIds.size})
              </option>
              <option value="FAILED">Target: Retry Failed Only</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-sm text-navy border-t border-[#E5E7EB] pt-3">
            <label className="flex items-center gap-2 font-medium">
              <input
                type="checkbox"
                checked={emailCh}
                onChange={(e) => setEmailCh(e.target.checked)}
              />
              Student Email ({hallTicketFormat === "IMAGE" ? "PNG" : "PDF"} attached)
            </label>
            <label className="flex items-center gap-2 font-medium">
              <input
                type="checkbox"
                checked={studentWaCh}
                onChange={(e) => setStudentWaCh(e.target.checked)}
              />
              Student WhatsApp (MSG91 {hallTicketFormat})
            </label>
            <label className="flex items-center gap-2 font-medium">
              <input
                type="checkbox"
                checked={parentWaCh}
                onChange={(e) => setParentWaCh(e.target.checked)}
              />
              Parent WhatsApp (MSG91 {hallTicketFormat})
            </label>
          </div>
        </CardContent>
      </Card>

      {/* Collapsible Live Previews Panel */}
      {showPreviews && (
        <Card className="border-gold-border">
          <CardHeader className="pb-3 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Eye className="h-5 w-5 text-gold-dark" />
                Live Dispatch Previews ({hallTicketFormat} &middot; QR {includeQrCode ? "ON" : "OFF"})
              </CardTitle>
              <CardDescription>
                Inspect the exact Hall Ticket, Email, and WhatsApp message candidates will receive.
              </CardDescription>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href={`/exams/${examId}/messages`}>Customize Messages</Link>
            </Button>
          </CardHeader>
          <CardContent className="grid gap-5 xl:grid-cols-3">
            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                1. Hall Ticket ({hallTicketFormat})
              </div>
              {hallTicketFormat === "IMAGE" ? (
                <div className="rounded-xl border border-[#D1D5DB] bg-canvas p-2 flex justify-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/api/exams/${examId}/template/preview?format=IMAGE&qr=${includeQrCode}`}
                    alt="Hall Ticket PNG Preview"
                    className="max-h-[380px] w-auto rounded border border-[#E5E7EB]"
                  />
                </div>
              ) : (
                <iframe
                  title="Hall Ticket PDF Preview"
                  src={`/api/exams/${examId}/template/preview?format=PDF&qr=${includeQrCode}#toolbar=0&navpanes=0`}
                  className="h-[388px] w-full rounded-xl border border-[#D1D5DB] bg-white"
                />
              )}
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                2. Email Message Preview
              </div>
              <EmailCardPreview
                title={`Hall Ticket: ${examTitle}`}
                subjectTemplate={hallTicketEmailSubject}
                bodyHtmlTemplate={hallTicketEmailBody}
                attachmentName={`DISHA26-KAT-100001.${hallTicketFormat === "IMAGE" ? "png" : "pdf"}`}
                helpline={helpline}
                values={{
                  student_name: initialRows[0]?.fullName || "Aarav Shetty",
                  hall_ticket_no: initialRows[0]?.hallTicketNo || "DISHA26-KAT-100001",
                  exam_title: examTitle,
                  exam_date: examDateLabel,
                  reporting_time: reportingTime,
                  venue,
                  download_url: "https://your-project.supabase.co/storage/v1/object/public/hall-tickets/...",
                }}
              />
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                3. WhatsApp Message Preview
              </div>
              <WhatsAppBubblePreview
                bodyTemplate={waHallTicketPreview}
                attachmentFormat={hallTicketFormat}
                attachmentFilename={`${initialRows[0]?.hallTicketNo || "DISHA26-KAT-100001"}.${hallTicketFormat === "IMAGE" ? "png" : "pdf"}`}
                variables={{
                  body_1: initialRows[0]?.fullName || "Aarav Shetty",
                  body_2: initialRows[0]?.hallTicketNo || "DISHA26-KAT-100001",
                  body_3: `${examTitle} — ${venue}`,
                  body_4: `${examDateLabel} • Report by ${reportingTime}. Carry photo ID.`,
                }}
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Live Batch Progress Bar */}
      {activeJob && (
        <Card className="border-gold-border bg-gold-soft/40">
          <CardContent className="p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Badge
                  variant={
                    activeJob.status === "COMPLETED"
                      ? "success"
                      : activeJob.status === "FAILED"
                      ? "danger"
                      : activeJob.status === "PAUSED"
                      ? "warning"
                      : "gold"
                  }
                >
                  {activeJob.status}
                </Badge>
                <span className="text-sm font-semibold text-navy">
                  {activeJob.processedCount} / {activeJob.totalCount} processed ({progressPct}%)
                </span>
                <span className="text-xs text-status-success">
                  {activeJob.successCount} ok
                </span>
                <span className="text-xs text-status-danger">
                  {activeJob.failedCount} failed
                </span>
              </div>

              {(activeJob.status === "RUNNING" ||
                activeJob.status === "PAUSED" ||
                activeJob.status === "QUEUED") && (
                <Button variant="outline" size="sm" onClick={togglePauseResume}>
                  {activeJob.status === "RUNNING" && runningLoop ? (
                    <>
                      <Pause className="h-3.5 w-3.5" /> Pause
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" /> Resume
                    </>
                  )}
                </Button>
              )}
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-white border border-gold-border">
              <div
                className="h-full bg-gold transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </CardContent>
        </Card>
      )}

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-lg border px-4 py-3 text-sm ${
            feedback.type === "success"
              ? "border-emerald-200 bg-status-success-bg text-status-success"
              : "border-red-200 bg-status-danger-bg text-status-danger"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Filters & Searchable Registrant Table */}
      <Card>
        <CardHeader className="pb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {(["ALL", "PENDING", "DUP", "SENT", "FAILED"] as const).map((tab) => (
              <Button
                key={tab}
                type="button"
                variant={filter === tab ? "default" : "outline"}
                size="sm"
                onClick={() => setFilter(tab)}
              >
                {tab === "DUP" ? "Duplicates" : tab}
              </Button>
            ))}
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Search name, HT no, phone..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-9 h-9 text-xs"
            />
          </div>
        </CardHeader>

        <CardContent>
          <div className="overflow-x-auto rounded-lg border border-[#E5E7EB]">
            <table className="w-full text-xs">
              <thead className="bg-navy text-white">
                <tr>
                  <th className="px-3 py-2.5 text-left w-8" />
                  <th className="px-3 py-2.5 text-left font-semibold">Hall Ticket No</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Student</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Phones</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Stage 1</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Stage 2 Status</th>
                  <th className="px-3 py-2.5 text-left font-semibold">PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB] bg-white">
                {filteredRows.map((r) => (
                  <tr key={r.id} className={r.isDuplicate ? "bg-amber-50/40" : ""}>
                    <td className="px-3 py-2.5">
                      {!r.isDuplicate && (
                        <input
                          type="checkbox"
                          checked={selectedIds.has(r.id)}
                          onChange={() => toggleSelect(r.id)}
                        />
                      )}
                    </td>
                    <td className="px-3 py-2.5 font-code font-semibold text-navy whitespace-nowrap">
                      {r.isDuplicate ? (
                        <Badge variant="warning">REPEAT (Row {r.duplicateOfRow})</Badge>
                      ) : (
                        r.hallTicketNo
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-navy">{r.fullName}</div>
                      <div className="text-[11px] text-slate-500">{r.email || "—"}</div>
                    </td>
                    <td className="px-3 py-2.5 font-code text-[11px] text-slate-600 whitespace-nowrap">
                      <div>S: {r.studentPhoneE164 || "—"}</div>
                      <div>P: {r.parentPhoneE164 || "—"}</div>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap text-[11px]">
                      <div>E: {r.ackEmailStatus || "—"}</div>
                      <div>WA: {r.ackWaStatus || "—"}</div>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap text-[11px]">
                      <div>E: {r.htEmailStatus || "—"}</div>
                      <div>S-WA: {r.htStudentWaStatus || "—"}</div>
                      <div>P-WA: {r.htParentWaStatus || "—"}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      {r.pdfPublicUrl ? (
                        <a
                          href={r.pdfPublicUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-status-info hover:underline font-medium"
                        >
                          View <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
                {filteredRows.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                      No matching registrations found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Confirmation Modal */}
      {confirmModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-[#E5E7EB] bg-white p-6 shadow-elevated space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-serif text-xl font-bold text-navy">
                  Confirm Hall Ticket Dispatch
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Exact counts computed for {confirmModal.totalStudents} eligible students:
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="text-slate-400 hover:text-navy"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-center">
              <div className="rounded-lg border border-[#E5E7EB] bg-canvas p-3">
                <div className="font-serif text-2xl font-bold text-navy">
                  {confirmModal.emailCount}
                </div>
                <div className="text-xs text-slate-600">Emails (PDF)</div>
              </div>
              <div className="rounded-lg border border-[#E5E7EB] bg-canvas p-3">
                <div className="font-serif text-2xl font-bold text-navy">
                  {confirmModal.studentWaCount}
                </div>
                <div className="text-xs text-slate-600">Student WhatsApps</div>
              </div>
              <div className="rounded-lg border border-[#E5E7EB] bg-canvas p-3">
                <div className="font-serif text-2xl font-bold text-navy">
                  {confirmModal.parentWaCount}
                </div>
                <div className="text-xs text-slate-600">Parent WhatsApps</div>
              </div>
              <div className="rounded-lg border border-gold-border bg-gold-soft p-3">
                <div className="font-serif text-2xl font-bold text-gold-dark">
                  {confirmModal.skippedSameParent}
                </div>
                <div className="text-xs text-gold-dark">Skipped Same Parent</div>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setConfirmModal(null)}>
                Cancel
              </Button>
              <Button variant="gold" onClick={confirmAndStartDispatch}>
                <Send className="h-4 w-4" />
                Confirm &amp; Dispatch Now
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
