"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Save,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Mail,
  MessageSquareText,
  Zap,
  RefreshCw,
  Info,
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
  EmailCardPreview,
  WhatsAppBubblePreview,
} from "@/components/messages/message-previews";
import { VisualEmailComposer } from "@/components/messages/visual-email-composer";
import {
  DEFAULT_CONFIRM_EMAIL_BODY,
  DEFAULT_CONFIRM_EMAIL_SUBJECT,
  DEFAULT_HALL_TICKET_EMAIL_BODY,
  DEFAULT_HALL_TICKET_EMAIL_SUBJECT,
  DEFAULT_WA_CONFIRM_PREVIEW,
  DEFAULT_WA_HALL_TICKET_PREVIEW,
  normalizePositionalWaTags,
} from "@/lib/email-defaults";

interface LiveMsg91Template {
  name: string;
  namespace: string;
  category: string;
  language: string;
  status: string;
  headerFormat: "NONE" | "DOCUMENT" | "IMAGE" | "VIDEO" | "TEXT";
  variables: string[];
  bodyText: string;
}

interface ExamMessagesStudioProps {
  examId: string;
  examTitle: string;
  examDateLabel: string;
  reportingTime: string;
  venue: string;
  helpline: string;
  resourceLink: string;
  hallTicketFormat: "PDF" | "IMAGE";
  initial: {
    autoSendConfirmation: boolean;
    autoSendEmail: boolean;
    autoSendStudentWa: boolean;
    autoSendParentWa: boolean;
    confirmEmailSubject: string;
    confirmEmailBody: string;
    hallTicketEmailSubject: string;
    hallTicketEmailBody: string;
    msg91ConfirmTemplateOverride: string;
    msg91ConfirmNamespaceOverride: string;
    msg91ConfirmPreviewText: string;
    msg91HallTicketTemplateOverride: string;
    msg91HallTicketNamespaceOverride: string;
    msg91HallTicketPreviewText: string;
  };
}

export function ExamMessagesStudio({
  examId,
  examTitle,
  examDateLabel,
  reportingTime,
  venue,
  helpline,
  resourceLink,
  hallTicketFormat,
  initial,
}: ExamMessagesStudioProps) {
  const [stage, setStage] = React.useState<"STAGE1" | "STAGE2">("STAGE1");
  const [form, setForm] = React.useState({
    autoSendConfirmation: initial.autoSendConfirmation ?? true,
    autoSendEmail: initial.autoSendEmail ?? true,
    autoSendStudentWa: initial.autoSendStudentWa ?? true,
    autoSendParentWa: initial.autoSendParentWa ?? false,
    confirmEmailSubject: initial.confirmEmailSubject || DEFAULT_CONFIRM_EMAIL_SUBJECT,
    confirmEmailBody: initial.confirmEmailBody || DEFAULT_CONFIRM_EMAIL_BODY,
    hallTicketEmailSubject:
      initial.hallTicketEmailSubject || DEFAULT_HALL_TICKET_EMAIL_SUBJECT,
    hallTicketEmailBody: initial.hallTicketEmailBody || DEFAULT_HALL_TICKET_EMAIL_BODY,
    msg91ConfirmTemplateOverride: initial.msg91ConfirmTemplateOverride || "",
    msg91ConfirmNamespaceOverride: initial.msg91ConfirmNamespaceOverride || "",
    msg91HallTicketTemplateOverride: initial.msg91HallTicketTemplateOverride || "",
    msg91HallTicketNamespaceOverride: initial.msg91HallTicketNamespaceOverride || "",
  });

  // Live approved templates fetched straight from MSG91
  const [msg91Templates, setMsg91Templates] = React.useState<LiveMsg91Template[]>([]);
  const [globalDefaults, setGlobalDefaults] = React.useState({
    confirmTemplateName: "",
    hallTicketTemplateName: "",
  });
  const [loadingTemplates, setLoadingTemplates] = React.useState(false);
  const [msg91Configured, setMsg91Configured] = React.useState(true);
  const [templateFetchError, setTemplateFetchError] = React.useState<string | null>(null);

  const [saving, setSaving] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const loadMsg91Templates = React.useCallback(async () => {
    setLoadingTemplates(true);
    setTemplateFetchError(null);
    try {
      const res = await fetch("/api/msg91/templates", { cache: "no-store" });
      const data = (await res.json().catch(() => ({}))) as {
        configured?: boolean;
        templates?: LiveMsg91Template[];
        defaults?: { confirmTemplateName: string; hallTicketTemplateName: string };
        error?: string;
      };
      if (!res.ok) {
        setTemplateFetchError(data.error || "Could not load approved templates from MSG91.");
        return;
      }
      setMsg91Configured(Boolean(data.configured));
      setMsg91Templates(data.templates ?? []);
      if (data.defaults) setGlobalDefaults(data.defaults);
    } catch {
      setTemplateFetchError("Network error while fetching MSG91 templates.");
    } finally {
      setLoadingTemplates(false);
    }
  }, []);

  React.useEffect(() => {
    void loadMsg91Templates();
  }, [loadMsg91Templates]);

  const effectiveConfirmName =
    form.msg91ConfirmTemplateOverride || globalDefaults.confirmTemplateName;
  const effectiveHallTicketName =
    form.msg91HallTicketTemplateOverride || globalDefaults.hallTicketTemplateName;

  const activeConfirmTpl = msg91Templates.find((t) => t.name === effectiveConfirmName) ?? null;
  const activeHallTicketTpl =
    msg91Templates.find((t) => t.name === effectiveHallTicketName) ?? null;

  const sampleValues = {
    student_name: "Aarav Shetty",
    hall_ticket_no: "DISHA26-KAT-100001",
    exam_title: examTitle,
    exam_date: examDateLabel,
    reporting_time: reportingTime || "09:00 AM",
    venue: venue || "Trisha Vidya College, Katapadi",
    centre: venue || "Katapadi / Udupi",
    resource_link: resourceLink || "https://trishaedu.com/resources",
    download_url: "https://your-project.supabase.co/storage/v1/object/public/hall-tickets/...",
  };

  const ext = hallTicketFormat === "IMAGE" ? "png" : "pdf";
  const sampleAttachmentName = `DISHA26-KAT-100001.${ext}`;

  // Build exact live WhatsApp variables matching whether template uses 3 or 4 body vars
  const confirmBodyVars = (activeConfirmTpl?.variables ?? []).filter((v) =>
    v.startsWith("body_")
  );
  const confirmBubbleVars =
    confirmBodyVars.length === 3
      ? {
          body_1: sampleValues.student_name,
          body_2: sampleValues.venue,
          body_3: sampleValues.resource_link,
          body_4: "",
        }
      : {
          body_1: sampleValues.student_name,
          body_2: sampleValues.hall_ticket_no,
          body_3: `${examTitle} — ${sampleValues.venue}`,
          body_4: sampleValues.resource_link,
        };

  const htBodyVars = (activeHallTicketTpl?.variables ?? []).filter((v) =>
    v.startsWith("body_")
  );
  const htBubbleVars = {
    body_1: sampleValues.student_name,
    body_2: sampleValues.hall_ticket_no,
    body_3: sampleValues.venue,
    body_4:
      htBodyVars.length >= 4
        ? `${examDateLabel} • Report by ${sampleValues.reporting_time}. Carry photo ID.`
        : "",
  };

  const handleSave = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/exams/${examId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          autoSendConfirmation: form.autoSendConfirmation,
          autoSendEmail: form.autoSendEmail,
          autoSendStudentWa: form.autoSendStudentWa,
          autoSendParentWa: form.autoSendParentWa,
          confirmEmailSubject: form.confirmEmailSubject,
          confirmEmailBody: form.confirmEmailBody,
          hallTicketEmailSubject: form.hallTicketEmailSubject,
          hallTicketEmailBody: form.hallTicketEmailBody,
          msg91ConfirmTemplateOverride: form.msg91ConfirmTemplateOverride || null,
          msg91ConfirmNamespaceOverride: form.msg91ConfirmNamespaceOverride || null,
          msg91HallTicketTemplateOverride: form.msg91HallTicketTemplateOverride || null,
          msg91HallTicketNamespaceOverride: form.msg91HallTicketNamespaceOverride || null,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Failed to save templates." });
        return;
      }
      setFeedback({
        type: "success",
        text: "Saved! Email edits apply immediately, and WhatsApp uses the selected approved MSG91 template.",
      });
    } finally {
      setSaving(false);
    }
  };

  const renderWhatsAppLivePanel = (isStage1: boolean) => {
    const activeTpl = isStage1 ? activeConfirmTpl : activeHallTicketTpl;
    const selectedOverride = isStage1
      ? form.msg91ConfirmTemplateOverride
      : form.msg91HallTicketTemplateOverride;
    const defaultName = isStage1
      ? globalDefaults.confirmTemplateName
      : globalDefaults.hallTicketTemplateName;

    const previewBodyText = activeTpl?.bodyText
      ? normalizePositionalWaTags(activeTpl.bodyText)
      : isStage1
      ? DEFAULT_WA_CONFIRM_PREVIEW
      : DEFAULT_WA_HALL_TICKET_PREVIEW;

    const attachmentFormat: "NONE" | "PDF" | "IMAGE" = isStage1
      ? "NONE"
      : activeTpl?.headerFormat === "IMAGE"
      ? "IMAGE"
      : "PDF";

    return (
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <MessageSquareText className="h-4 w-4 text-status-success" />
                {isStage1
                  ? "Stage 1 Confirmation WhatsApp (MSG91)"
                  : "Stage 2 Hall Ticket WhatsApp (MSG91)"}
              </CardTitle>
              <CardDescription className="mt-1">
                Live read-only preview pulled straight from your approved MSG91 templates.
              </CardDescription>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <Button asChild variant="outline" size="sm" className="h-8 px-2.5 text-xs">
                <Link href="/whatsapp">+ New Template</Link>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 px-2.5 text-xs"
                onClick={() => void loadMsg91Templates()}
                disabled={loadingTemplates}
              >
                <RefreshCw
                  className={`h-3 w-3 ${loadingTemplates ? "animate-spin" : ""}`}
                />
                Refresh
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Honest explanation banner */}
          <div className="flex items-start gap-2 rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-2.5 text-xs text-slate-700">
            <Info className="h-4 w-4 text-status-info shrink-0 mt-0.5" />
            <span>
              WhatsApp wording is controlled and approved by Meta inside{" "}
              <strong>MSG91</strong> (not editable here). Pick any approved template
              below to switch what this exam sends — the preview updates live from MSG91.
            </span>
          </div>

          {!msg91Configured && (
            <div className="rounded-md border border-amber-200 bg-status-warning-bg px-3 py-2 text-xs text-status-warning">
              MSG91 is not configured yet. Add your Auth Key &amp; Integrated Number in{" "}
              <Link href="/whatsapp" className="underline font-semibold">
                MSG91 &amp; WhatsApp
              </Link>
              .
            </div>
          )}

          {templateFetchError && (
            <div className="rounded-md border border-red-200 bg-status-danger-bg px-3 py-2 text-xs text-status-danger">
              {templateFetchError}
            </div>
          )}

          {/* Dropdown Picker of Real Approved MSG91 Templates */}
          <div className="space-y-1.5">
            <Label className="text-xs">Choose Approved MSG91 Template for This Exam</Label>
            <select
              className="flex h-10 w-full rounded-md border border-[#D1D5DB] bg-white px-3 text-sm text-navy"
              value={selectedOverride}
              onChange={(e) => {
                const chosenName = e.target.value;
                const chosenTpl = msg91Templates.find((t) => t.name === chosenName);
                if (isStage1) {
                  setForm((p) => ({
                    ...p,
                    msg91ConfirmTemplateOverride: chosenName,
                    msg91ConfirmNamespaceOverride: chosenTpl?.namespace || "",
                  }));
                } else {
                  setForm((p) => ({
                    ...p,
                    msg91HallTicketTemplateOverride: chosenName,
                    msg91HallTicketNamespaceOverride: chosenTpl?.namespace || "",
                  }));
                }
              }}
            >
              <option value="">
                Use Global Default{defaultName ? ` (${defaultName})` : ""}
              </option>
              {msg91Templates.map((t) => (
                <option key={t.name} value={t.name}>
                  {t.name} — {t.language} ({t.headerFormat}) [{t.status}]
                </option>
              ))}
            </select>
          </div>

          {/* Live Metadata Pills from MSG91 */}
          {activeTpl && (
            <div className="flex flex-wrap gap-1.5">
              <Badge
                variant={
                  activeTpl.status.toLowerCase() === "approved" ? "success" : "warning"
                }
              >
                {activeTpl.status.toUpperCase()}
              </Badge>
              <Badge variant="outline" className="font-code text-[10px]">
                Lang: {activeTpl.language}
              </Badge>
              <Badge variant="outline" className="font-code text-[10px]">
                Header: {activeTpl.headerFormat}
              </Badge>
              <Badge variant="outline" className="font-code text-[10px]">
                {activeTpl.variables.filter((v) => v.startsWith("body_")).length} body vars
              </Badge>
            </div>
          )}

          {!isStage1 &&
            activeTpl &&
            ((hallTicketFormat === "PDF" && activeTpl.headerFormat !== "DOCUMENT") ||
              (hallTicketFormat === "IMAGE" && activeTpl.headerFormat !== "IMAGE")) && (
              <div className="rounded-md border border-amber-200 bg-status-warning-bg px-3 py-2 text-xs text-status-warning">
                <strong>Format mismatch:</strong> Your exam sends{" "}
                <strong>{hallTicketFormat}</strong>, but this template expects a{" "}
                <strong>{activeTpl.headerFormat}</strong> header. Pick a matching template
                or switch format in Template Studio.
              </div>
            )}

          {/* Exact Live WhatsApp Bubble Preview */}
          <WhatsAppBubblePreview
            title={
              activeTpl
                ? `Live from MSG91 • ${activeTpl.name}`
                : "WhatsApp Business Account • Preview"
            }
            bodyTemplate={previewBodyText}
            attachmentFormat={attachmentFormat}
            attachmentFilename={sampleAttachmentName}
            variables={isStage1 ? confirmBubbleVars : htBubbleVars}
          />
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-5">
      {/* Crisp single-row top bar */}
      <Card>
        <CardContent className="p-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <Button asChild variant="outline" size="sm" className="shrink-0">
              <Link href={`/exams/${examId}`}>
                <ArrowLeft className="h-3.5 w-3.5" /> Back
              </Link>
            </Button>
            <div className="min-w-0">
              <div className="font-serif text-base font-bold text-navy truncate">
                {examTitle} — Message Templates &amp; Previews
              </div>
              <div className="text-xs text-slate-500">
                Edit Email in plain English on the left; preview &amp; pick live approved MSG91 WhatsApp templates on the right.
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              type="button"
              variant={stage === "STAGE1" ? "default" : "outline"}
              size="sm"
              onClick={() => setStage("STAGE1")}
            >
              Stage 1: Confirmation
            </Button>
            <Button
              type="button"
              variant={stage === "STAGE2" ? "default" : "outline"}
              size="sm"
              onClick={() => setStage("STAGE2")}
            >
              Stage 2: Hall Ticket ({hallTicketFormat})
            </Button>
            <Button
              type="button"
              variant="gold"
              size="sm"
              onClick={handleSave}
              disabled={saving}
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              Save Templates
            </Button>
          </div>
        </CardContent>
      </Card>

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

      {stage === "STAGE1" ? (
        <div className="space-y-5">
          {/* Auto-Send Confirmation Controls */}
          <Card className="border-gold-border bg-gold-soft/50">
            <CardContent className="p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-navy">
                  <Zap className="h-4 w-4 text-gold-dark" />
                  Automatic Registration Confirmation (Every New Student)
                </div>
                <Badge variant={form.autoSendConfirmation ? "success" : "outline"}>
                  {form.autoSendConfirmation ? "AUTO-SEND ON" : "PAUSED"}
                </Badge>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">
                Every time a new student submits the Google Form and the Sheet syncs (every 60s via scheduled cron in production, or when you click <strong>Sync Sheet Now</strong>), ExamFlow automatically assigns their Hall Ticket No and sends the messages below:
              </p>
              <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-navy">
                <label className="flex items-center gap-2 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(form.autoSendConfirmation)}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, autoSendConfirmation: e.target.checked }))
                    }
                  />
                  Enable Auto-Confirmation
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(form.autoSendEmail)}
                    disabled={!form.autoSendConfirmation}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, autoSendEmail: e.target.checked }))
                    }
                  />
                  Send Confirmation Email
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(form.autoSendStudentWa)}
                    disabled={!form.autoSendConfirmation}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, autoSendStudentWa: e.target.checked }))
                    }
                  />
                  Send Student WhatsApp
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(form.autoSendParentWa)}
                    disabled={!form.autoSendConfirmation}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, autoSendParentWa: e.target.checked }))
                    }
                  />
                  Send Parent WhatsApp
                </label>
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-6 xl:grid-cols-2">
            {/* Stage 1 Email (Editable!) */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Mail className="h-4 w-4 text-gold-dark" />
                    Stage 1 Confirmation Email
                  </CardTitle>
                  <Badge variant="info">Editable • Sent Directly</Badge>
                </div>
                <CardDescription>
                  Whatever you write here is the <strong>exact email</strong> students receive automatically.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label>Email Subject Line</Label>
                  <Input
                    value={form.confirmEmailSubject}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, confirmEmailSubject: e.target.value }))
                    }
                  />
                </div>

                <VisualEmailComposer
                  stage="STAGE1"
                  label="Confirmation Email Message"
                  valueHtml={form.confirmEmailBody}
                  onChangeHtml={(html) =>
                    setForm((p) => ({ ...p, confirmEmailBody: html }))
                  }
                />

                <EmailCardPreview
                  title={examTitle}
                  subjectTemplate={form.confirmEmailSubject}
                  bodyHtmlTemplate={form.confirmEmailBody}
                  values={sampleValues}
                  helpline={helpline}
                />
              </CardContent>
            </Card>

            {/* Stage 1 WhatsApp (Live from MSG91!) */}
            {renderWhatsAppLivePanel(true)}
          </div>
        </div>
      ) : (
        <div className="grid gap-6 xl:grid-cols-2">
          {/* Stage 2 Email (Editable!) */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Mail className="h-4 w-4 text-gold-dark" />
                  Stage 2 Hall Ticket Email
                </CardTitle>
                <Badge variant="gold">Editable • Attaches .{ext}</Badge>
              </div>
              <CardDescription>
                Whatever you write here is the <strong>exact email</strong> sent with the Hall Ticket attached.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label>Email Subject Line</Label>
                <Input
                  value={form.hallTicketEmailSubject}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, hallTicketEmailSubject: e.target.value }))
                  }
                />
              </div>

              <VisualEmailComposer
                stage="STAGE2"
                label="Hall Ticket Email Message"
                valueHtml={form.hallTicketEmailBody}
                onChangeHtml={(html) =>
                  setForm((p) => ({ ...p, hallTicketEmailBody: html }))
                }
              />

              <EmailCardPreview
                title={`Hall Ticket: ${examTitle}`}
                subjectTemplate={form.hallTicketEmailSubject}
                bodyHtmlTemplate={form.hallTicketEmailBody}
                values={sampleValues}
                attachmentName={sampleAttachmentName}
                helpline={helpline}
              />
            </CardContent>
          </Card>

          {/* Stage 2 WhatsApp (Live from MSG91!) */}
          {renderWhatsAppLivePanel(false)}
        </div>
      )}
    </div>
  );
}
