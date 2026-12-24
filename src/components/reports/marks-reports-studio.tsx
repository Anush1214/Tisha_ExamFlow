"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Upload,
  FileSpreadsheet,
  Eye,
  Send,
  Loader2,
  ShieldCheck,
  QrCode,
  Save,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  DEFAULT_REPORT_EMAIL_BODY,
  DEFAULT_REPORT_EMAIL_SUBJECT,
  DEFAULT_REPORT_FIELDS,
  REPORT_PLACEHOLDER_FIELDS,
  type StudentMarksData,
} from "@/lib/marks-report-defaults";
import type { TemplateFieldConfig } from "@/lib/template-defaults";

export interface ReportStudentRow {
  id: string;
  sheetRowIndex: number;
  hallTicketNo: string | null;
  fullName: string;
  email: string | null;
  studentPhoneE164: string | null;
  parentPhoneE164: string | null;
  marksJson: StudentMarksData | null;
  marksMatchStatus: string | null;
  marksMatchNote: string | null;
  reportPublicUrl: string | null;
  reportEmailStatus: string | null;
  reportStudentWaStatus: string | null;
  reportParentWaStatus: string | null;
}

interface Props {
  exam: {
    id: string;
    title: string;
    googleSheetUrl: string | null;
    marksSheetUrl: string | null;
    marksSheetTabName: string | null;
    reportFormat: "PDF" | "IMAGE";
    reportIncludeQrCode: boolean;
    reportTemplateAssetUrl: string | null;
    reportTemplateFieldsJson: TemplateFieldConfig[] | null;
    reportEmailSubject: string | null;
    reportEmailBody: string | null;
    msg91ReportTemplateOverride: string | null;
    msg91ReportNamespaceOverride: string | null;
    hasEmailAccount: boolean;
  };
  students: ReportStudentRow[];
}

export function MarksReportsStudio({ exam, students }: Props) {
  const router = useRouter();
  const [tab, setTab] = React.useState<"import" | "template" | "dispatch">("import");

  // Import state
  const [importSource, setImportSource] = React.useState<"SHEET" | "CSV">("CSV");
  const [sheetUrl, setSheetUrl] = React.useState(exam.marksSheetUrl || exam.googleSheetUrl || "");
  const [sheetTabName, setSheetTabName] = React.useState(exam.marksSheetTabName || "Marks");
  const [csvText, setCsvText] = React.useState("");
  const [importing, setImporting] = React.useState(false);
  const [importBanner, setImportBanner] = React.useState<{
    type: "ok" | "err";
    text: string;
    unmatched?: Array<{ sourceRow: number; hallTicketNo: string; importedName: string; reason: string }>;
  } | null>(null);

  // Template state
  const [reportFormat, setReportFormat] = React.useState<"PDF" | "IMAGE">(exam.reportFormat);
  const [includeQr, setIncludeQr] = React.useState(exam.reportIncludeQrCode);
  const [templateAssetUrl, setTemplateAssetUrl] = React.useState<string | null>(
    exam.reportTemplateAssetUrl
  );
  const [fields, setFields] = React.useState<TemplateFieldConfig[]>(
    exam.reportTemplateFieldsJson && exam.reportTemplateFieldsJson.length > 0
      ? exam.reportTemplateFieldsJson
      : DEFAULT_REPORT_FIELDS
  );
  const [savingTemplate, setSavingTemplate] = React.useState(false);
  const [templateMsg, setTemplateMsg] = React.useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [previewKey, setPreviewKey] = React.useState(0);

  // Dispatch state
  const [emailSubject, setEmailSubject] = React.useState(
    exam.reportEmailSubject || DEFAULT_REPORT_EMAIL_SUBJECT
  );
  const [emailBody, setEmailBody] = React.useState(
    exam.reportEmailBody || DEFAULT_REPORT_EMAIL_BODY
  );
  const [waTemplateOverride, setWaTemplateOverride] = React.useState(
    exam.msg91ReportTemplateOverride || ""
  );
  const [waNamespaceOverride, setWaNamespaceOverride] = React.useState(
    exam.msg91ReportNamespaceOverride || ""
  );
  const [sendEmail, setSendEmail] = React.useState(true);
  const [sendStudentWa, setSendStudentWa] = React.useState(true);
  const [sendParentWa, setSendParentWa] = React.useState(false);
  const [dispatching, setDispatching] = React.useState(false);
  const [dispatchMsg, setDispatchMsg] = React.useState<{ type: "ok" | "err"; text: string } | null>(null);

  const verifiedStudents = students.filter(
    (s) => s.marksMatchStatus === "VERIFIED" && Boolean(s.marksJson)
  );
  const mismatchStudents = students.filter(
    (s) => s.marksMatchStatus === "MISMATCH_NAME" || s.marksMatchStatus === "MISMATCH_PHONE"
  );
  const duplicateStudents = students.filter((s) => s.marksMatchStatus === "DUPLICATE_ROW");
  const pendingSend = verifiedStudents.filter(
    (s) => s.reportEmailStatus !== "SENT" && s.reportStudentWaStatus !== "SUBMITTED"
  );

  const handleCsvFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setCsvText(String(reader.result || ""));
    reader.readAsText(file);
  };

  const handleImport = async () => {
    setImporting(true);
    setImportBanner(null);
    try {
      const res = await fetch(`/api/exams/${exam.id}/reports/import`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: importSource,
          sheetUrl,
          sheetTabName,
          csvText,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setImportBanner({ type: "err", text: data.error || "Import failed." });
        return;
      }
      setImportBanner({
        type: "ok",
        text: `Imported ${data.totalRowsParsed} row(s): ${data.verifiedCount} VERIFIED, ${data.mismatchCount} mismatch blocked, ${data.duplicateCount} duplicate blocked, ${(data.unmatched || []).length} unmatched.`,
        unmatched: data.unmatched || [],
      });
      router.refresh();
    } finally {
      setImporting(false);
    }
  };

  const handleTemplateUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setTemplateMsg({ type: "err", text: "Template file must be under 4 MB." });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setTemplateAssetUrl(String(reader.result || ""));
    reader.readAsDataURL(file);
  };

  const handleSaveTemplate = async () => {
    setSavingTemplate(true);
    setTemplateMsg(null);
    try {
      const res = await fetch(`/api/exams/${exam.id}/reports/template`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reportFormat,
          reportIncludeQrCode: includeQr,
          reportTemplateAssetUrl: templateAssetUrl,
          reportTemplateFieldsJson: fields,
          reportEmailSubject: emailSubject,
          reportEmailBody: emailBody,
          msg91ReportTemplateOverride: waTemplateOverride || null,
          msg91ReportNamespaceOverride: waNamespaceOverride || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setTemplateMsg({ type: "err", text: data.error || "Save failed." });
        return;
      }
      setTemplateMsg({ type: "ok", text: "Marks Report template & delivery settings saved." });
      setPreviewKey((k) => k + 1);
      router.refresh();
    } finally {
      setSavingTemplate(false);
    }
  };

  const handleDispatch = async (dryRun: boolean) => {
    if (verifiedStudents.length === 0) {
      setDispatchMsg({ type: "err", text: "No VERIFIED students available to dispatch." });
      return;
    }
    if (!dryRun) {
      const ok = window.confirm(
        `Send personalized Final Marks Reports to ${verifiedStudents.length} VERIFIED student(s)?\n\n` +
          `${mismatchStudents.length + duplicateStudents.length} mismatched/duplicate row(s) are strictly BLOCKED and will NOT be sent.`
      );
      if (!ok) return;
    }
    setDispatching(true);
    setDispatchMsg(null);
    try {
      const res = await fetch(`/api/exams/${exam.id}/reports/dispatch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(dryRun ? { dryRunRegistrationId: verifiedStudents[0]?.id } : {}),
          channels: {
            email: sendEmail,
            studentWa: sendStudentWa,
            parentWa: sendParentWa,
            forceResend: dryRun,
          },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setDispatchMsg({ type: "err", text: data.error || "Dispatch failed." });
        return;
      }
      setDispatchMsg({
        type: "ok",
        text: dryRun
          ? `Dry run complete for ${data.results?.[0]?.hallTicketNo} (${data.results?.[0]?.studentName}). Email: ${data.results?.[0]?.emailResult}, WA: ${data.results?.[0]?.studentWaResult}.`
          : `Dispatched personalized Final Marks Reports to ${data.count} VERIFIED student(s)!`,
      });
      router.refresh();
    } finally {
      setDispatching(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card>
        <CardContent className="p-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Button asChild variant="outline" size="sm">
                <Link href={`/exams/${exam.id}`}>
                  <ArrowLeft className="h-3.5 w-3.5" /> Back
                </Link>
              </Button>
              <Badge variant="gold">Extra Module</Badge>
            </div>
            <h2 className="font-serif text-2xl font-bold text-navy flex items-center gap-2">
              <Award className="h-6 w-6 text-gold-dark" />
              {exam.title} — Final Marks Reports
            </h2>
            <p className="text-xs text-slate-600">
              Strict identity verification ensures every student receives <strong>only their own</strong> scorecard.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["import", "1. Import & Verify"],
                ["template", "2. Report Template"],
                ["dispatch", "3. Send Reports"],
              ] as const
            ).map(([key, label]) => (
              <Button
                key={key}
                type="button"
                size="sm"
                variant={tab === key ? "default" : "outline"}
                onClick={() => setTab(key)}
              >
                {label}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Safety KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-status-success">
              Verified &amp; Safe to Send
            </div>
            <div className="font-serif text-2xl font-bold text-navy mt-0.5 tabular-nums">
              {verifiedStudents.length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-status-danger">
              Mismatches Blocked
            </div>
            <div className="font-serif text-2xl font-bold text-navy mt-0.5 tabular-nums">
              {mismatchStudents.length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-status-warning">
              Duplicates Blocked
            </div>
            <div className="font-serif text-2xl font-bold text-navy mt-0.5 tabular-nums">
              {duplicateStudents.length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Pending Delivery
            </div>
            <div className="font-serif text-2xl font-bold text-navy mt-0.5 tabular-nums">
              {pendingSend.length}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tab 1: Import & Verify */}
      {tab === "import" && (
        <div className="space-y-5">
          <div className="flex items-start gap-2.5 rounded-lg border border-blue-200 bg-blue-50/70 px-4 py-3 text-xs text-blue-900">
            <ShieldCheck className="h-4 w-4 text-status-info shrink-0 mt-0.5" />
            <div>
              <strong>Zero-Mixup Protection Active:</strong> Rows are matched strictly by exact{" "}
              <code>Hall Ticket No</code> and cross-checked against the registered student&apos;s{" "}
              <strong>Name</strong> and <strong>Phone</strong>. Any mismatch or duplicate Hall Ticket No is automatically{" "}
              <strong>blocked</strong> from sending until you fix it.
            </div>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Import Student Marks</CardTitle>
              <CardDescription>
                Include columns like <code>Hall Ticket No</code>, <code>Student Name</code>, any subject columns (e.g., <code>Maths</code>, <code>Physics</code>), <code>Total</code>, <code>Max Marks</code>, <code>Percentage</code>, <code>Grade</code>, <code>Rank</code>, <code>Remarks</code>.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={importSource === "CSV" ? "default" : "outline"}
                  onClick={() => setImportSource("CSV")}
                >
                  <Upload className="h-3.5 w-3.5" /> Upload / Paste CSV
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={importSource === "SHEET" ? "default" : "outline"}
                  onClick={() => setImportSource("SHEET")}
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" /> Import from Google Sheet
                </Button>
              </div>

              {importSource === "CSV" ? (
                <div className="space-y-3">
                  <div>
                    <Label htmlFor="marks-csv-file">Upload CSV File</Label>
                    <Input id="marks-csv-file" type="file" accept=".csv,text/csv" onChange={handleCsvFile} />
                  </div>
                  <div>
                    <Label htmlFor="marks-csv-text">Or Paste CSV Rows</Label>
                    <textarea
                      id="marks-csv-text"
                      rows={5}
                      value={csvText}
                      onChange={(e) => setCsvText(e.target.value)}
                      placeholder={`Hall Ticket No,Student Name,Mock 1 - Accounting Max,Mock 1 - Accounting,Mock 2 - Accounting Max,Mock 2 - Accounting,Mock 1 - Business Laws Max,Mock 1 - Business Laws,Mock 2 - Business Laws Max,Mock 2 - Business Laws\nDISHA26-KAT-100001,Arya G Bhat,100,40,100,45,100,Absent,100,55`}
                      className="w-full rounded-md border border-[#D1D5DB] bg-white px-3 py-2 text-xs font-code focus:outline-none focus:ring-2 focus:ring-gold"
                    />
                  </div>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <Label htmlFor="marks-sheet-url">Google Sheet URL (shared with bot)</Label>
                    <Input
                      id="marks-sheet-url"
                      value={sheetUrl}
                      onChange={(e) => setSheetUrl(e.target.value)}
                      placeholder="https://docs.google.com/spreadsheets/d/..."
                    />
                  </div>
                  <div>
                    <Label htmlFor="marks-sheet-tab">Worksheet Tab Name</Label>
                    <Input
                      id="marks-sheet-tab"
                      value={sheetTabName}
                      onChange={(e) => setSheetTabName(e.target.value)}
                      placeholder="Marks"
                    />
                  </div>
                </div>
              )}

              <Button type="button" variant="gold" onClick={handleImport} disabled={importing}>
                {importing ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                {importing ? "Verifying & Importing..." : "Import & Verify Marks"}
              </Button>

              {importBanner && (
                <div
                  className={`rounded-lg border px-4 py-3 text-xs space-y-1.5 ${
                    importBanner.type === "ok"
                      ? "border-emerald-200 bg-status-success-bg text-status-success"
                      : "border-red-200 bg-status-danger-bg text-status-danger"
                  }`}
                >
                  <div className="font-semibold">{importBanner.text}</div>
                  {importBanner.unmatched && importBanner.unmatched.length > 0 && (
                    <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded p-2 mt-1">
                      <strong>Unmatched rows (not imported):</strong>{" "}
                      {importBanner.unmatched
                        .slice(0, 6)
                        .map((u) => `Row ${u.sourceRow} (${u.hallTicketNo || "empty"}: ${u.reason})`)
                        .join(" · ")}
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Identity Verification Table</CardTitle>
              <CardDescription>
                Click <strong>Preview</strong> on any student to visually confirm their exact scorecard before dispatching.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto rounded-lg border border-[#E5E7EB]">
                <table className="w-full text-xs">
                  <thead className="bg-navy text-white">
                    <tr>
                      <th className="px-3 py-2.5 text-left">Hall Ticket No</th>
                      <th className="px-3 py-2.5 text-left">Registered Student</th>
                      <th className="px-3 py-2.5 text-left">Marks Sheet Name</th>
                      <th className="px-3 py-2.5 text-left">Score / % / Grade</th>
                      <th className="px-3 py-2.5 text-left">Match Check</th>
                      <th className="px-3 py-2.5 text-left">Delivery</th>
                      <th className="px-3 py-2.5 text-right">Preview</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB] bg-white">
                    {students.map((s) => {
                      const m = s.marksJson;
                      const isVerified = s.marksMatchStatus === "VERIFIED";
                      const isMismatch =
                        s.marksMatchStatus === "MISMATCH_NAME" ||
                        s.marksMatchStatus === "MISMATCH_PHONE";
                      return (
                        <tr
                          key={s.id}
                          className={
                            isMismatch
                              ? "bg-red-50/50"
                              : s.marksMatchStatus === "DUPLICATE_ROW"
                              ? "bg-amber-50/50"
                              : ""
                          }
                        >
                          <td className="px-3 py-2.5 font-code font-semibold text-navy whitespace-nowrap">
                            {s.hallTicketNo || "—"}
                          </td>
                          <td className="px-3 py-2.5 font-medium text-navy">{s.fullName}</td>
                          <td className="px-3 py-2.5 text-slate-600">{m?.importedName || "—"}</td>
                          <td className="px-3 py-2.5 text-slate-700 whitespace-nowrap">
                            {m
                              ? [
                                  m.maxTotal ? `${m.total}/${m.maxTotal}` : m.total,
                                  m.percentage,
                                  m.grade,
                                ]
                                  .filter(Boolean)
                                  .join(" · ")
                              : "No marks imported"}
                          </td>
                          <td className="px-3 py-2.5">
                            {isVerified ? (
                              <Badge variant="success" className="gap-1">
                                <CheckCircle2 className="h-3 w-3" /> VERIFIED
                              </Badge>
                            ) : isMismatch ? (
                              <div className="space-y-0.5">
                                <Badge variant="danger" className="gap-1">
                                  <XCircle className="h-3 w-3" /> {s.marksMatchStatus}
                                </Badge>
                                {s.marksMatchNote && (
                                  <div className="text-[10px] text-red-700 max-w-[200px]">
                                    {s.marksMatchNote}
                                  </div>
                                )}
                              </div>
                            ) : s.marksMatchStatus === "DUPLICATE_ROW" ? (
                              <Badge variant="warning" className="gap-1">
                                <AlertTriangle className="h-3 w-3" /> DUPLICATE
                              </Badge>
                            ) : (
                              <Badge variant="outline">NOT IMPORTED</Badge>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-[11px] text-slate-600 whitespace-nowrap">
                            E: <strong>{s.reportEmailStatus || "—"}</strong> · WA:{" "}
                            <strong>{s.reportStudentWaStatus || "—"}</strong>
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <a
                              href={`/api/exams/${exam.id}/reports/preview?regId=${s.id}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded border border-[#D1D5DB] bg-white px-2.5 py-1 text-[11px] font-semibold text-navy hover:bg-canvas"
                            >
                              <Eye className="h-3 w-3" /> Preview
                            </a>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Tab 2: Template Studio */}
      {tab === "template" && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Report Card Template &amp; Fields</CardTitle>
              <CardDescription>
                Upload a blank A4 PDF/PNG certificate or scorecard, or leave blank to use the built-in Trisha A4 Report Card.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="inline-flex rounded-md border border-[#D1D5DB] bg-white p-0.5">
                  {(["PDF", "IMAGE"] as const).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => setReportFormat(fmt)}
                      className={`rounded px-3 py-1 text-xs font-semibold ${
                        reportFormat === fmt ? "bg-navy text-white" : "text-slate-600"
                      }`}
                    >
                      {fmt === "PDF" ? "PDF Document" : "Image (PNG)"}
                    </button>
                  ))}
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-navy cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeQr}
                    onChange={(e) => setIncludeQr(e.target.checked)}
                  />
                  <QrCode className="h-3.5 w-3.5 text-gold-dark" /> Include QR Code
                </label>
              </div>

              <div className="space-y-2">
                <Label htmlFor="report-tpl-upload">Upload Custom Blank Template (PDF/PNG, max 4 MB)</Label>
                <div className="flex items-center gap-2">
                  <Input
                    id="report-tpl-upload"
                    type="file"
                    accept="application/pdf,image/png,image/jpeg"
                    onChange={handleTemplateUpload}
                  />
                  {templateAssetUrl && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setTemplateAssetUrl(null)}
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Built-in
                    </Button>
                  )}
                </div>
                <p className="text-[11px] text-slate-500">
                  Current: <strong>{templateAssetUrl ? "Custom Uploaded Template" : "Built-in Trisha A4 Report Card"}</strong>
                </p>
              </div>

              {templateAssetUrl && (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  <div className="text-xs font-semibold text-navy">Overlay Field Positions (% from top-left)</div>
                  {fields.map((f, idx) => (
                    <div key={f.id} className="grid grid-cols-5 gap-1.5 items-center text-[11px]">
                      <select
                        value={f.key}
                        onChange={(e) => {
                          const next = [...fields];
                          next[idx] = { ...f, key: e.target.value };
                          setFields(next);
                        }}
                        className="col-span-2 rounded border border-[#D1D5DB] px-1.5 py-1 bg-white"
                      >
                        {REPORT_PLACEHOLDER_FIELDS.map((p) => (
                          <option key={p.key} value={p.key}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                      <Input
                        type="number"
                        value={f.xPct}
                        onChange={(e) => {
                          const next = [...fields];
                          next[idx] = { ...f, xPct: Number(e.target.value) };
                          setFields(next);
                        }}
                        className="h-7 text-[11px]"
                        title="X %"
                      />
                      <Input
                        type="number"
                        value={f.yPct}
                        onChange={(e) => {
                          const next = [...fields];
                          next[idx] = { ...f, yPct: Number(e.target.value) };
                          setFields(next);
                        }}
                        className="h-7 text-[11px]"
                        title="Y %"
                      />
                      <Input
                        type="number"
                        value={f.fontSize}
                        onChange={(e) => {
                          const next = [...fields];
                          next[idx] = { ...f, fontSize: Number(e.target.value) };
                          setFields(next);
                        }}
                        className="h-7 text-[11px]"
                        title="Font Size"
                      />
                    </div>
                  ))}
                </div>
              )}

              <Button type="button" variant="gold" onClick={handleSaveTemplate} disabled={savingTemplate}>
                {savingTemplate ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Save Template &amp; Refresh Preview
              </Button>

              {templateMsg && (
                <p
                  className={`text-xs font-medium ${
                    templateMsg.type === "ok" ? "text-status-success" : "text-status-danger"
                  }`}
                >
                  {templateMsg.text}
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Live Report Preview</CardTitle>
              <CardDescription>
                Shows the first student (or sample data) rendered with your saved settings.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="rounded-lg border border-[#E5E7EB] overflow-hidden bg-slate-100 h-[540px]">
                <iframe
                  key={previewKey}
                  src={`/api/exams/${exam.id}/reports/preview?format=${reportFormat}&v=${previewKey}`}
                  title="Marks Report Preview"
                  className="w-full h-full"
                />
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Tab 3: Dispatch */}
      {tab === "dispatch" && (
        <Card>
          <CardHeader>
            <CardTitle>Send Verified Final Marks Reports</CardTitle>
            <CardDescription>
              Only the <strong>{verifiedStudents.length} VERIFIED</strong> student(s) can receive reports. Mismatched or duplicate rows are blocked automatically.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-5 text-sm text-navy">
              <label className="flex items-center gap-2 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={sendEmail}
                  onChange={(e) => setSendEmail(e.target.checked)}
                />
                Student Email ({reportFormat} attached)
              </label>
              <label className="flex items-center gap-2 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={sendStudentWa}
                  onChange={(e) => setSendStudentWa(e.target.checked)}
                />
                Student WhatsApp (MSG91)
              </label>
              <label className="flex items-center gap-2 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={sendParentWa}
                  onChange={(e) => setSendParentWa(e.target.checked)}
                />
                Parent WhatsApp (MSG91)
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="rep-email-subj">Report Email Subject</Label>
                <Input
                  id="rep-email-subj"
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="rep-wa-tpl">MSG91 Template Override (optional)</Label>
                <Input
                  id="rep-wa-tpl"
                  value={waTemplateOverride}
                  onChange={(e) => setWaTemplateOverride(e.target.value)}
                  placeholder="Uses global Stage 2 template if blank"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="rep-email-body">Report Email Body</Label>
              <textarea
                id="rep-email-body"
                rows={5}
                value={emailBody}
                onChange={(e) => setEmailBody(e.target.value)}
                className="w-full rounded-md border border-[#D1D5DB] bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gold"
              />
            </div>

            <div>
              <Label htmlFor="rep-wa-ns">MSG91 Namespace Override (optional)</Label>
              <Input
                id="rep-wa-ns"
                value={waNamespaceOverride}
                onChange={(e) => setWaNamespaceOverride(e.target.value)}
                placeholder="Auto-filled from MSG91 if blank"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Button type="button" variant="outline" onClick={handleSaveTemplate} disabled={savingTemplate}>
                <Save className="h-4 w-4" /> Save Message Settings
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => void handleDispatch(true)}
                disabled={dispatching || verifiedStudents.length === 0}
              >
                Dry Run (1 Verified Student)
              </Button>
              <Button
                type="button"
                variant="gold"
                onClick={() => void handleDispatch(false)}
                disabled={dispatching || verifiedStudents.length === 0}
              >
                {dispatching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                Send to {verifiedStudents.length} Verified Student(s)
              </Button>
            </div>

            {dispatchMsg && (
              <div
                className={`rounded-lg border px-4 py-3 text-xs font-medium ${
                  dispatchMsg.type === "ok"
                    ? "border-emerald-200 bg-status-success-bg text-status-success"
                    : "border-red-200 bg-status-danger-bg text-status-danger"
                }`}
              >
                {dispatchMsg.text}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
