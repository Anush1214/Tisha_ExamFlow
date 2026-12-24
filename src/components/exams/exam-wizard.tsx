"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
  ArrowRight,
  ArrowLeft,
  Loader2,
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  Columns3,
  Hash,
  MailCheck,
  Plus,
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
import type { CampusPreset } from "@/lib/constants";
import {
  previewHallTicketPattern,
  type CodeLookupEntry,
  type ColumnMapping,
} from "@/lib/pattern-engine";
import {
  DEFAULT_CONFIRM_EMAIL_BODY,
  DEFAULT_CONFIRM_EMAIL_SUBJECT,
  DEFAULT_WA_CONFIRM_PREVIEW,
} from "@/lib/email-defaults";
import {
  DEFAULT_TEMPLATE_FIELDS,
  DISHA_TEMPLATE_FIELDS,
} from "@/lib/template-defaults";
import {
  EmailCardPreview,
  WhatsAppBubblePreview,
} from "@/components/messages/message-previews";
import { VisualEmailComposer } from "@/components/messages/visual-email-composer";

interface EmailOption {
  id: string;
  label: string;
  fromEmail: string;
}

const MAPPING_FIELDS: Array<{ key: keyof ColumnMapping; label: string; required?: boolean }> = [
  { key: "fullName", label: "Student Full Name", required: true },
  { key: "email", label: "Student Email" },
  { key: "studentPhone", label: "Student Mobile / WhatsApp" },
  { key: "parentPhone", label: "Parent Mobile / WhatsApp" },
  { key: "centre", label: "Exam Centre / Campus" },
  { key: "classOrCategory", label: "Class / Category / Course" },
  { key: "schoolOrCollege", label: "School / College" },
  { key: "district", label: "District / City" },
  { key: "custom_1", label: "Custom Field 1 (Hall Ticket)" },
  { key: "custom_2", label: "Custom Field 2 (Hall Ticket)" },
];

export function ExamWizard({
  campusPresets,
  emailAccounts,
  serviceAccountEmail,
}: {
  campusPresets: CampusPreset[];
  emailAccounts: EmailOption[];
  serviceAccountEmail: string;
}) {
  const router = useRouter();
  const [step, setStep] = React.useState(1);
  const [copiedBot, setCopiedBot] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [testingSheet, setTestingSheet] = React.useState(false);
  const [loadingHeaders, setLoadingHeaders] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  // Step 1 state
  const [title, setTitle] = React.useState("");
  const [campus, setCampus] = React.useState(campusPresets[0]?.name ?? "");
  const [examDate, setExamDate] = React.useState("");
  const [reportingTime, setReportingTime] = React.useState("09:00 AM");
  const [venueDefault, setVenueDefault] = React.useState(
    campusPresets[0]?.defaultVenue ?? ""
  );
  const [resourceLink, setResourceLink] = React.useState("");
  const [helpline, setHelpline] = React.useState("+91 97385 29738 | +91 97405 51602");
  const [gatePin, setGatePin] = React.useState("1234");
  const [enforceExamDayOnly, setEnforceExamDayOnly] = React.useState(true);
  const [googleFormUrl, setGoogleFormUrl] = React.useState("");
  const [googleSheetUrl, setGoogleSheetUrl] = React.useState("");
  const [spreadsheetId, setSpreadsheetId] = React.useState("");
  const [sheetTitle, setSheetTitle] = React.useState("");
  const [availableTabs, setAvailableTabs] = React.useState<string[]>([]);
  const [sheetTabName, setSheetTabName] = React.useState("Form Responses 1");

  // Step 2 state
  const [headers, setHeaders] = React.useState<string[]>([]);
  const [sampleData, setSampleData] = React.useState<string[][]>([]);
  const [columnMapping, setColumnMapping] = React.useState<ColumnMapping>({});

  // Step 3 state
  const [prefix, setPrefix] = React.useState("DISHA26");
  const [year, setYear] = React.useState(String(new Date().getFullYear()).slice(-2));
  const [regFormatPattern, setRegFormatPattern] = React.useState(
    "{PREFIX}-{CENTRE_CODE}-{CLASS_CODE}{SEQ:4}"
  );
  const [centreLookups, setCentreLookups] = React.useState<CodeLookupEntry[]>(
    campusPresets.slice(0, 3).map((c) => ({
      matchValue: c.shortName,
      code: c.code,
      venue: c.defaultVenue,
    }))
  );
  const [classLookups, setClassLookups] = React.useState<CodeLookupEntry[]>([
    { matchValue: "10th", code: "10" },
    { matchValue: "II PUC", code: "12" },
  ]);

  // Step 4 state
  const [emailAccountId, setEmailAccountId] = React.useState(emailAccounts[0]?.id ?? "");
  const [hallTicketFormat, setHallTicketFormat] = React.useState<"PDF" | "IMAGE">("PDF");
  const [includeQrCode, setIncludeQrCode] = React.useState(true);
  const [templateFile, setTemplateFile] = React.useState<File | null>(null);
  const [templateDataUrl, setTemplateDataUrl] = React.useState<string | null>(null);
  const [useDishaLayout, setUseDishaLayout] = React.useState(true);
  const [htPreviewUrl, setHtPreviewUrl] = React.useState<string | null>(null);
  const [htPreviewIsImage, setHtPreviewIsImage] = React.useState(false);
  const [htPreviewLoading, setHtPreviewLoading] = React.useState(false);
  const [htPreviewError, setHtPreviewError] = React.useState<string | null>(null);
  const [autoSendConfirmation, setAutoSendConfirmation] = React.useState(true);
  const [autoSendEmail, setAutoSendEmail] = React.useState(true);
  const [autoSendStudentWa, setAutoSendStudentWa] = React.useState(true);
  const [autoSendParentWa, setAutoSendParentWa] = React.useState(false);
  const [confirmEmailSubject, setConfirmEmailSubject] = React.useState(
    DEFAULT_CONFIRM_EMAIL_SUBJECT
  );
  const [confirmEmailBody, setConfirmEmailBody] = React.useState(
    DEFAULT_CONFIRM_EMAIL_BODY
  );
  const [msg91ConfirmTemplateOverride, setMsg91ConfirmTemplateOverride] =
    React.useState("");
  const [msg91ConfirmPreviewText, setMsg91ConfirmPreviewText] = React.useState(
    DEFAULT_WA_CONFIRM_PREVIEW
  );

  const livePreview = previewHallTicketPattern(
    regFormatPattern,
    { prefix, year, centres: centreLookups, classes: classLookups },
    1
  );

  const handleSelectTemplateFile = (file: File | null) => {
    setTemplateFile(file);
    setHtPreviewError(null);
    if (!file) {
      setTemplateDataUrl(null);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setTemplateDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const renderWizardTemplatePreview = React.useCallback(async () => {
    setHtPreviewLoading(true);
    setHtPreviewError(null);
    try {
      const isPdfFile = Boolean(templateDataUrl?.startsWith("data:application/pdf"));
      const effectiveFormat: "PDF" | "IMAGE" =
        isPdfFile && hallTicketFormat === "IMAGE" ? "PDF" : hallTicketFormat;

      const res = await fetch("/api/templates/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "PDF_OVERLAY",
          outputFormat: effectiveFormat,
          includeQrCode,
          templateAssetUrl: templateDataUrl,
          templateFields: useDishaLayout ? DISHA_TEMPLATE_FIELDS : DEFAULT_TEMPLATE_FIELDS,
          sampleData: {
            examTitle: title || "DISHA 2026 Scholarship Test",
            campus: campus || "Katapadi / Udupi",
            hallTicketNo: livePreview,
            studentName: "Aarav Shetty",
            classOrCategory: "10th Standard",
            schoolOrCollege: "SVS Vidya High School, Katapadi",
            parentPhone: "+91 97405 51602",
            studentPhone: "+91 97385 29738",
            district: "Udupi",
            centre: campusPresets[0]?.shortName || "Katapadi / Udupi",
            venue: venueDefault || campus || "Trisha Vidya College, Katapadi",
            examDate: examDate || null,
            reportingTime: reportingTime || "09:00 AM",
            helpline,
          },
        }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setHtPreviewError(err.error || "Could not generate preview.");
        return;
      }
      const contentType = res.headers.get("content-type") || "";
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      setHtPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return url;
      });
      setHtPreviewIsImage(contentType.includes("image/"));
    } finally {
      setHtPreviewLoading(false);
    }
  }, [
    campus,
    campusPresets,
    examDate,
    hallTicketFormat,
    helpline,
    includeQrCode,
    livePreview,
    reportingTime,
    templateDataUrl,
    title,
    useDishaLayout,
    venueDefault,
  ]);

  // Automatically render the uploaded template preview when moving onto Step 4
  React.useEffect(() => {
    if (step === 4) {
      void renderWizardTemplatePreview();
    }
  }, [step, renderWizardTemplatePreview]);

  React.useEffect(() => {
    return () => {
      if (htPreviewUrl) URL.revokeObjectURL(htPreviewUrl);
    };
  }, [htPreviewUrl]);

  const copyBotEmail = async () => {
    if (!serviceAccountEmail) return;
    await navigator.clipboard.writeText(serviceAccountEmail);
    setCopiedBot(true);
    setTimeout(() => setCopiedBot(false), 2000);
  };

  const handleTestSheet = async () => {
    setError(null);
    setNotice(null);
    if (!googleSheetUrl.trim()) {
      setError("Paste a Google Sheet URL first.");
      return;
    }
    setTestingSheet(true);
    try {
      const res = await fetch("/api/sheets/inspect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sheetUrl: googleSheetUrl }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        spreadsheetId?: string;
        title?: string;
        tabs?: string[];
      };
      if (!res.ok) {
        if (data.spreadsheetId) setSpreadsheetId(data.spreadsheetId);
        setError(data.error || "Could not access Google Sheet.");
        return;
      }
      setSpreadsheetId(data.spreadsheetId || "");
      setSheetTitle(data.title || "");
      setAvailableTabs(data.tabs || []);
      if (data.tabs?.[0]) setSheetTabName(data.tabs[0]);
      setNotice(`Connected to "${data.title}" (${data.tabs?.length ?? 0} tabs found).`);
    } finally {
      setTestingSheet(false);
    }
  };

  const handleFetchHeaders = async (tab = sheetTabName) => {
    if (!spreadsheetId) {
      setError("Run 'Test Sheet Access' in Step 1 first to fetch live headers.");
      return;
    }
    setLoadingHeaders(true);
    setError(null);
    try {
      const res = await fetch("/api/sheets/headers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ spreadsheetId, tabName: tab }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        headers?: string[];
        sampleData?: string[][];
        suggestedMapping?: ColumnMapping;
      };
      if (!res.ok) {
        setError(data.error || "Failed to load sheet headers.");
        return;
      }
      setHeaders(data.headers || []);
      setSampleData(data.sampleData || []);
      setColumnMapping(data.suggestedMapping || {});
      setNotice(`Auto-mapped Row 1 headers from "${tab}". Review and adjust below.`);
    } finally {
      setLoadingHeaders(false);
    }
  };

  const handleCreateExam = async () => {
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/exams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          campus,
          examDate: examDate || null,
          reportingTime,
          venueDefault,
          resourceLink,
          helpline,
          gatePin,
          enforceExamDayOnly,
          googleFormUrl,
          googleSheetUrl,
          spreadsheetId: spreadsheetId || null,
          sheetTabName,
          emailAccountId: emailAccountId || null,
          columnMappingJson: columnMapping,
          regFormatPattern,
          codeLookupsJson: {
            prefix,
            year,
            centres: centreLookups.filter((c) => c.matchValue.trim()),
            classes: classLookups.filter((c) => c.matchValue.trim()),
          },
          hallTicketFormat,
          includeQrCode,
          autoSendConfirmation,
          autoSendEmail,
          autoSendStudentWa,
          autoSendParentWa,
          confirmEmailSubject,
          confirmEmailBody,
          msg91ConfirmTemplateOverride: msg91ConfirmTemplateOverride || null,
          msg91ConfirmPreviewText,
          status: "ACTIVE",
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        exam?: { id: string };
      };
      if (!res.ok || !data.exam) {
        setError(data.error || "Failed to create exam.");
        return;
      }

      // If staff picked a blank Hall Ticket template inside the wizard, upload it immediately
      if (templateFile) {
        const fd = new FormData();
        fd.append("file", templateFile);
        await fetch(`/api/exams/${data.exam.id}/template/upload`, {
          method: "POST",
          body: fd,
        });
        if (useDishaLayout) {
          await fetch(`/api/exams/${data.exam.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              templateFieldsJson: DISHA_TEMPLATE_FIELDS,
            }),
          });
        }
      }

      router.push(templateFile ? `/exams/${data.exam.id}/template` : `/exams/${data.exam.id}`);
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  const steps = [
    { num: 1, title: "Details & Google Links", icon: FileSpreadsheet },
    { num: 2, title: "Header Auto-Mapper", icon: Columns3 },
    { num: 3, title: "Hall Ticket Format & Upload", icon: Hash },
    { num: 4, title: "Preview & Confirmations", icon: MailCheck },
  ];

  return (
    <div className="space-y-6">
      {/* Stepper */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {steps.map((s) => {
          const active = step === s.num;
          const completed = step > s.num;
          return (
            <button
              key={s.num}
              type="button"
              onClick={() => setStep(s.num)}
              className={`flex items-center gap-3 rounded-lg border px-4 py-3 text-left transition-all ${
                active
                  ? "border-gold bg-gold-soft shadow-sm"
                  : completed
                  ? "border-emerald-200 bg-white"
                  : "border-[#E5E7EB] bg-white hover:border-gold-border"
              }`}
            >
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  active
                    ? "bg-gold text-white"
                    : completed
                    ? "bg-status-success text-white"
                    : "bg-navy-50 text-navy"
                }`}
              >
                {completed ? <Check className="h-4 w-4" /> : s.num}
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Step {s.num}
                </div>
                <div className="text-xs font-semibold text-navy truncate">{s.title}</div>
              </div>
            </button>
          );
        })}
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-status-danger-bg px-4 py-3 text-sm text-status-danger">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-status-success-bg px-4 py-3 text-sm text-status-success">
          <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* STEP 1 */}
      {step === 1 && (
        <Card>
          <CardHeader>
            <CardTitle>Exam Details &amp; Google Links</CardTitle>
            <CardDescription>
              Zero per-exam scripting: share the exam&apos;s Google Sheet with the Service Account bot below, paste its URL, and verify access.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-lg border border-gold-border bg-gold-soft px-4 py-3">
              <div className="flex-1 min-w-0">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-gold-dark">
                  1. Share Google Sheet (Editor Role) With This Bot Email
                </div>
                <code className="font-code text-xs text-navy break-all">
                  {serviceAccountEmail || "Configure GOOGLE_SERVICE_ACCOUNT_EMAIL in .env"}
                </code>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={copyBotEmail}
                disabled={!serviceAccountEmail}
              >
                {copiedBot ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedBot ? "Copied" : "Copy Bot Email"}
              </Button>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Exam Title *</Label>
                <Input
                  required
                  placeholder="e.g., DISHA 2026 Scholarship Test"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Campus Preset *</Label>
                <select
                  className="flex h-10 w-full rounded-md border border-[#D1D5DB] bg-white px-3 text-sm text-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                  value={campus}
                  onChange={(e) => {
                    setCampus(e.target.value);
                    const preset = campusPresets.find((c) => c.name === e.target.value);
                    if (preset) setVenueDefault(preset.defaultVenue);
                  }}
                >
                  {campusPresets.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name} ({c.code})
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Exam Date</Label>
                <Input
                  type="date"
                  value={examDate}
                  onChange={(e) => setExamDate(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Reporting Time</Label>
                <Input
                  placeholder="09:00 AM"
                  value={reportingTime}
                  onChange={(e) => setReportingTime(e.target.value)}
                />
              </div>
              <div className="space-y-1.5 md:col-span-2">
                <Label>Default Venue Address</Label>
                <Input
                  value={venueDefault}
                  onChange={(e) => setVenueDefault(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>PYQ / Resource Link (sent in confirmation)</Label>
                <Input
                  placeholder="https://trishaedu.com/resources"
                  value={resourceLink}
                  onChange={(e) => setResourceLink(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Exam Helpline</Label>
                <Input
                  value={helpline}
                  onChange={(e) => setHelpline(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>4-Digit Gate Volunteer PIN *</Label>
                <Input
                  maxLength={4}
                  className="font-code tracking-widest"
                  value={gatePin}
                  onChange={(e) => setGatePin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                />
              </div>
              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2 text-sm text-navy">
                  <input
                    type="checkbox"
                    checked={enforceExamDayOnly}
                    onChange={(e) => setEnforceExamDayOnly(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Enforce exam-day check-in only (IST)
                </label>
              </div>
              <div className="space-y-1.5 md:col-span-2">
                <Label>Google Form URL (reference)</Label>
                <Input
                  placeholder="https://docs.google.com/forms/d/..."
                  value={googleFormUrl}
                  onChange={(e) => setGoogleFormUrl(e.target.value)}
                />
              </div>
              <div className="space-y-1.5 md:col-span-2">
                <Label>Google Sheet URL *</Label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <Input
                    placeholder="https://docs.google.com/spreadsheets/d/..."
                    value={googleSheetUrl}
                    onChange={(e) => setGoogleSheetUrl(e.target.value)}
                    className="flex-1"
                  />
                  <Button
                    type="button"
                    variant="default"
                    onClick={handleTestSheet}
                    disabled={testingSheet}
                    className="shrink-0"
                  >
                    {testingSheet && <Loader2 className="h-4 w-4 animate-spin" />}
                    Test Sheet Access
                  </Button>
                </div>
                {sheetTitle && (
                  <p className="text-xs text-status-success">
                    Verified access to <strong>{sheetTitle}</strong> (ID:{" "}
                    <code className="font-code">{spreadsheetId}</code>)
                  </p>
                )}
              </div>
              {availableTabs.length > 0 && (
                <div className="space-y-1.5 md:col-span-2">
                  <Label>Worksheet Tab</Label>
                  <select
                    className="flex h-10 w-full rounded-md border border-[#D1D5DB] bg-white px-3 text-sm text-navy"
                    value={sheetTabName}
                    onChange={(e) => setSheetTabName(e.target.value)}
                  >
                    {availableTabs.map((tab) => (
                      <option key={tab} value={tab}>
                        {tab}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 2 */}
      {step === 2 && (
        <Card>
          <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <CardTitle>Dynamic Header Auto-Mapper</CardTitle>
              <CardDescription>
                Map your Google Form&apos;s Row 1 column headers to Trisha ExamFlow fields. You can also edit mappings later.
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="secondary"
              onClick={() => handleFetchHeaders()}
              disabled={loadingHeaders || !spreadsheetId}
            >
              {loadingHeaders && <Loader2 className="h-4 w-4 animate-spin" />}
              Fetch Sheet Headers
            </Button>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-4 md:grid-cols-2">
              {MAPPING_FIELDS.map((field) => (
                <div key={field.key} className="space-y-1.5">
                  <Label>
                    {field.label}{" "}
                    {field.required && <span className="text-status-danger">*</span>}
                  </Label>
                  {headers.length > 0 ? (
                    <select
                      className="flex h-10 w-full rounded-md border border-[#D1D5DB] bg-white px-3 text-sm text-navy"
                      value={columnMapping[field.key] ?? ""}
                      onChange={(e) =>
                        setColumnMapping((prev) => ({
                          ...prev,
                          [field.key]: e.target.value || undefined,
                        }))
                      }
                    >
                      <option value="">— Not mapped —</option>
                      {headers.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <Input
                      placeholder={`Exact Row 1 header name (e.g., ${field.label})`}
                      value={columnMapping[field.key] ?? ""}
                      onChange={(e) =>
                        setColumnMapping((prev) => ({
                          ...prev,
                          [field.key]: e.target.value || undefined,
                        }))
                      }
                    />
                  )}
                </div>
              ))}
            </div>

            {sampleData.length > 0 && headers.length > 0 && (
              <div className="overflow-x-auto rounded-lg border border-[#E5E7EB]">
                <table className="w-full text-xs">
                  <thead className="bg-navy text-white">
                    <tr>
                      {headers.slice(0, 6).map((h) => (
                        <th key={h} className="px-3 py-2 text-left font-semibold whitespace-nowrap">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB] bg-white">
                    {sampleData.map((row, idx) => (
                      <tr key={idx}>
                        {row.slice(0, 6).map((cell, ci) => (
                          <td key={ci} className="px-3 py-2 text-slate-700 whitespace-nowrap">
                            {cell || "—"}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* STEP 3 */}
      {step === 3 && (
        <Card>
          <CardHeader>
            <CardTitle>Hall Ticket Number Format Builder</CardTitle>
            <CardDescription>
              Use tokens: <code>{"{PREFIX}"}</code>, <code>{"{YEAR}"}</code>,{" "}
              <code>{"{CENTRE_CODE}"}</code>, <code>{"{CLASS_CODE}"}</code>,{" "}
              <code>{"{SEQ:3}"}</code>, <code>{"{SEQ:4}"}</code>, <code>{"{SEQ:5}"}</code>.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="rounded-xl border border-gold-border bg-gold-soft px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-gold-dark">
                  Live Sample Hall Ticket No
                </div>
                <div className="font-code text-2xl font-bold text-navy mt-0.5">
                  {livePreview}
                </div>
              </div>
              <Badge variant="gold">Atomic DB Counter</Badge>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Prefix Token</Label>
                <Input
                  className="font-code uppercase"
                  value={prefix}
                  onChange={(e) => setPrefix(e.target.value.toUpperCase())}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Year Token</Label>
                <Input
                  className="font-code"
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Format Pattern</Label>
                <Input
                  className="font-code"
                  value={regFormatPattern}
                  onChange={(e) => setRegFormatPattern(e.target.value)}
                />
              </div>
            </div>

            {/* Centre Lookups */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-semibold">Centre Value-to-Code Lookup</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setCentreLookups((p) => [
                      ...p,
                      { matchValue: "", code: "", venue: "" },
                    ])
                  }
                >
                  <Plus className="h-3.5 w-3.5" /> Add Centre
                </Button>
              </div>
              {centreLookups.map((entry, idx) => (
                <div key={idx} className="grid gap-2 md:grid-cols-12 items-center">
                  <Input
                    className="md:col-span-4"
                    placeholder="Form value (e.g., Katapadi / Udupi)"
                    value={entry.matchValue}
                    onChange={(e) =>
                      setCentreLookups((p) =>
                        p.map((x, i) => (i === idx ? { ...x, matchValue: e.target.value } : x))
                      )
                    }
                  />
                  <Input
                    className="md:col-span-2 font-code uppercase"
                    placeholder="Code (UDU)"
                    value={entry.code}
                    onChange={(e) =>
                      setCentreLookups((p) =>
                        p.map((x, i) =>
                          i === idx ? { ...x, code: e.target.value.toUpperCase() } : x
                        )
                      )
                    }
                  />
                  <Input
                    className="md:col-span-5"
                    placeholder="Resolved venue address"
                    value={entry.venue ?? ""}
                    onChange={(e) =>
                      setCentreLookups((p) =>
                        p.map((x, i) => (i === idx ? { ...x, venue: e.target.value } : x))
                      )
                    }
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="md:col-span-1 text-status-danger"
                    onClick={() => setCentreLookups((p) => p.filter((_, i) => i !== idx))}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>

            {/* Class Lookups */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-semibold">Class / Category Lookup</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setClassLookups((p) => [...p, { matchValue: "", code: "" }])
                  }
                >
                  <Plus className="h-3.5 w-3.5" /> Add Class
                </Button>
              </div>
              {classLookups.map((entry, idx) => (
                <div key={idx} className="grid gap-2 md:grid-cols-12 items-center">
                  <Input
                    className="md:col-span-7"
                    placeholder="Form value (e.g., 10th Standard)"
                    value={entry.matchValue}
                    onChange={(e) =>
                      setClassLookups((p) =>
                        p.map((x, i) => (i === idx ? { ...x, matchValue: e.target.value } : x))
                      )
                    }
                  />
                  <Input
                    className="md:col-span-4 font-code uppercase"
                    placeholder="Code (10)"
                    value={entry.code}
                    onChange={(e) =>
                      setClassLookups((p) =>
                        p.map((x, i) =>
                          i === idx ? { ...x, code: e.target.value.toUpperCase() } : x
                        )
                      )
                    }
                  />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="md:col-span-1 text-status-danger"
                  onClick={() => setClassLookups((p) => p.filter((_, i) => i !== idx))}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
              ))}
            </div>

            {/* Upload Hall Ticket Template & Format Options — RIGHT IN STEP 3 */}
            <div className="border-t border-[#E5E7EB] pt-6 space-y-5">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Hall Ticket Delivery Format</Label>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant={hallTicketFormat === "PDF" ? "default" : "outline"}
                      size="sm"
                      onClick={() => setHallTicketFormat("PDF")}
                    >
                      PDF Document
                    </Button>
                    <Button
                      type="button"
                      variant={hallTicketFormat === "IMAGE" ? "default" : "outline"}
                      size="sm"
                      onClick={() => setHallTicketFormat("IMAGE")}
                    >
                      Image (PNG)
                    </Button>
                  </div>
                </div>

                <div className="flex items-end pb-1">
                  <label className="flex items-center gap-2 rounded-md border border-[#D1D5DB] bg-canvas/70 px-3 py-2 text-sm font-medium text-navy cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeQrCode}
                      onChange={(e) => setIncludeQrCode(e.target.checked)}
                    />
                    Include QR verification code on Hall Tickets
                  </label>
                </div>
              </div>

              <div className="rounded-xl border-2 border-dashed border-gold bg-gold-soft/60 p-5 space-y-3">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="font-serif text-base font-bold text-navy">
                      Upload Your Blank Hall Ticket Template (PDF / PNG / JPG)
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Upload the exam&apos;s actual template (e.g., DISHA SSLC or PUC Hall Ticket). You will see it filled with sample details on the <strong>next step</strong>!
                    </p>
                  </div>
                  <label className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-md bg-gold px-4 text-sm font-semibold text-white shadow-sm hover:bg-gold-hover">
                    {templateFile ? "Replace Template" : "Upload Template"}
                    <input
                      type="file"
                      accept="application/pdf,image/png,image/jpeg"
                      className="hidden"
                      onChange={(e) =>
                        handleSelectTemplateFile(e.target.files?.[0] ?? null)
                      }
                    />
                  </label>
                </div>

                {templateFile && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-emerald-200 bg-white px-3.5 py-2.5 text-xs">
                    <span className="font-semibold text-status-success truncate">
                      Uploaded: {templateFile.name} ({Math.round(templateFile.size / 1024)} KB) — ready to preview on Step 4!
                    </span>
                    <div className="flex items-center gap-3">
                      <label className="flex items-center gap-1.5 text-navy font-medium cursor-pointer">
                        <input
                          type="checkbox"
                          checked={useDishaLayout}
                          onChange={(e) => setUseDishaLayout(e.target.checked)}
                        />
                        Auto-apply DISHA SSLC/PUC table layout
                      </label>
                      <button
                        type="button"
                        onClick={() => handleSelectTemplateFile(null)}
                        className="text-status-danger font-semibold hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 4 */}
      {step === 4 && (
        <Card>
          <CardHeader>
            <CardTitle>Sender Email &amp; Instant Confirmation</CardTitle>
            <CardDescription>
              Pick which verified SMTP account sends for this exam and configure Stage 1 auto-confirmations.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-1.5">
              <Label>Sender Email Account</Label>
              <select
                className="flex h-10 w-full rounded-md border border-[#D1D5DB] bg-white px-3 text-sm text-navy"
                value={emailAccountId}
                onChange={(e) => setEmailAccountId(e.target.value)}
              >
                <option value="">— Select later —</option>
                {emailAccounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.label} ({acc.fromEmail})
                  </option>
                ))}
              </select>
            </div>

            <div className="rounded-lg border border-[#E5E7EB] bg-canvas/70 p-4 space-y-3">
              <label className="flex items-center gap-2 text-sm font-semibold text-navy">
                <input
                  type="checkbox"
                  checked={autoSendConfirmation}
                  onChange={(e) => setAutoSendConfirmation(e.target.checked)}
                />
                Automatically send Stage 1 confirmation when new registrations sync
              </label>
              <div className="flex flex-wrap gap-6 pl-6 text-sm text-slate-700">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={autoSendEmail}
                    disabled={!autoSendConfirmation}
                    onChange={(e) => setAutoSendEmail(e.target.checked)}
                  />
                  Confirmation Email
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={autoSendStudentWa}
                    disabled={!autoSendConfirmation}
                    onChange={(e) => setAutoSendStudentWa(e.target.checked)}
                  />
                  Student WhatsApp (MSG91)
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={autoSendParentWa}
                    disabled={!autoSendConfirmation}
                    onChange={(e) => setAutoSendParentWa(e.target.checked)}
                  />
                  Parent WhatsApp (MSG91)
                </label>
              </div>
            </div>

            {/* LIVE PREVIEW OF THE UPLOADED HALL TICKET TEMPLATE */}
            <div className="rounded-xl border border-gold-border bg-canvas/70 p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-gold-dark">
                    Live Hall Ticket Preview {templateFile ? `— ${templateFile.name}` : "— Built-in Trisha Template"}
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {templateFile
                      ? `Showing your actual uploaded template filled with sample candidate details (${livePreview}) • QR ${includeQrCode ? "ON" : "OFF"}.`
                      : "No custom template uploaded in Step 3 yet — showing default Trisha Admit Card. Go back to Step 3 to upload your PDF/PNG template."}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void renderWizardTemplatePreview()}
                  disabled={htPreviewLoading}
                >
                  {htPreviewLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : null}
                  Refresh Preview
                </Button>
              </div>

              {htPreviewError && (
                <div className="rounded-md border border-red-200 bg-status-danger-bg px-3 py-2 text-xs text-status-danger">
                  {htPreviewError}
                </div>
              )}

              {htPreviewLoading ? (
                <div className="flex h-[420px] items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-sm text-slate-600 gap-2">
                  <Loader2 className="h-5 w-5 animate-spin text-gold-dark" />
                  Rendering your uploaded Hall Ticket template...
                </div>
              ) : htPreviewUrl ? (
                htPreviewIsImage ? (
                  <div className="flex justify-center rounded-lg border border-[#E5E7EB] bg-white p-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={htPreviewUrl}
                      alt="Uploaded Hall Ticket Template Preview"
                      className="max-h-[600px] w-auto rounded border border-[#E5E7EB] shadow-sm"
                    />
                  </div>
                ) : (
                  <iframe
                    title="Uploaded Hall Ticket Template Preview"
                    src={`${htPreviewUrl}#toolbar=0&navpanes=0`}
                    className="h-[600px] w-full rounded-lg border border-[#E5E7EB] bg-white"
                  />
                )
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label>Confirmation Email Subject</Label>
              <Input
                value={confirmEmailSubject}
                onChange={(e) => setConfirmEmailSubject(e.target.value)}
              />
            </div>

            <VisualEmailComposer
              stage="STAGE1"
              label="Confirmation Email Message"
              valueHtml={confirmEmailBody}
              onChangeHtml={setConfirmEmailBody}
            />

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Per-Exam MSG91 Confirm Template Override (Optional)</Label>
                <Input
                  className="font-code text-xs"
                  placeholder="Leave blank for global default"
                  value={msg91ConfirmTemplateOverride}
                  onChange={(e) => setMsg91ConfirmTemplateOverride(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>WhatsApp Preview Copy</Label>
                <textarea
                  rows={4}
                  className="w-full rounded-md border border-[#D1D5DB] bg-white px-3 py-2 font-code text-xs text-navy"
                  value={msg91ConfirmPreviewText}
                  onChange={(e) => setMsg91ConfirmPreviewText(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-5 lg:grid-cols-2 pt-2 border-t border-[#E5E7EB]">
              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Live Stage 1 Email Preview
                </div>
                <EmailCardPreview
                  title={title || "DISHA 2026 Scholarship Test"}
                  subjectTemplate={confirmEmailSubject}
                  bodyHtmlTemplate={confirmEmailBody}
                  helpline={helpline}
                  values={{
                    student_name: "Aarav Shetty",
                    hall_ticket_no: livePreview,
                    exam_title: title || "DISHA 2026 Scholarship Test",
                    exam_date: examDate || "15 Feb 2026",
                    venue: venueDefault || campus || "Katapadi Campus",
                    resource_link: resourceLink || "https://trishaedu.com/",
                  }}
                />
              </div>
              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Live Stage 1 WhatsApp Preview
                </div>
                <WhatsAppBubblePreview
                  bodyTemplate={msg91ConfirmPreviewText}
                  attachmentFormat="NONE"
                  variables={{
                    body_1: "Aarav Shetty",
                    body_2: livePreview,
                    body_3: `${title || "DISHA 2026"} — ${venueDefault || campus || "Katapadi Campus"}`,
                    body_4: resourceLink || "Your Hall Ticket will be sent soon.",
                  }}
                />
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Navigation Bar */}
      <div className="flex items-center justify-between pt-2">
        <Button
          type="button"
          variant="outline"
          disabled={step === 1}
          onClick={() => setStep((s) => Math.max(1, s - 1))}
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Button>

        {step < 4 ? (
          <Button
            type="button"
            variant="default"
            onClick={() => {
              if (step === 1 && !title.trim()) {
                setError("Please enter an Exam Title before continuing.");
                return;
              }
              setError(null);
              setStep((s) => s + 1);
            }}
          >
            Continue
            <ArrowRight className="h-4 w-4" />
          </Button>
        ) : (
          <Button
            type="button"
            variant="gold"
            size="lg"
            disabled={saving}
            onClick={handleCreateExam}
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Create Exam &amp; Open Workspace
          </Button>
        )}
      </div>
    </div>
  );
}
