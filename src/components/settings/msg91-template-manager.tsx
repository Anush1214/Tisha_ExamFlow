"use client";

import * as React from "react";
import {
  Plus,
  RefreshCw,
  Send,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Eye,
  X,
  FileCheck2,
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
import { WhatsAppBubblePreview } from "@/components/messages/message-previews";
import { normalizePositionalWaTags } from "@/lib/email-defaults";

export interface LiveMsg91Template {
  name: string;
  namespace: string;
  category: string;
  language: string;
  status: string;
  rejectionReason: string | null;
  headerFormat: "NONE" | "DOCUMENT" | "IMAGE" | "VIDEO" | "TEXT";
  variables: string[];
  bodyText: string;
}

const STARTER_PRESETS = {
  CONFIRM: {
    templateName: "exam_registration_confirmed_v2",
    headerFormat: "NONE" as const,
    bodyText: `Hello {{1}}!

Thank you for registering for our upcoming examination at Trisha Group of Institutions.

*Venue:* {{2}}
*Preparation Material:* {{3}}

Your official Hall Ticket will be shared separately before the exam.

*Best wishes,*
*Team Trisha*`,
    examples: ["Aarav Shetty", "Trisha Vidya College, Katapadi, Udupi", "https://trishaedu.com/"],
    footerText: "Trisha Group of Institutions",
  },
  HALL_TICKET_PDF: {
    templateName: "exam_hall_ticket_pdf_v2",
    headerFormat: "DOCUMENT" as const,
    bodyText: `Hello {{1}}!

Your official *Hall Ticket* is attached above as a PDF.

*Hall Ticket No:* {{2}}
*Venue:* {{3}}

Please carry a copy along with your photo ID card. Wishing you all the best!

*Team Trisha*`,
    examples: ["Aarav Shetty", "DISHA26-KAT-100001", "Trisha Vidya College, Katapadi, Udupi"],
    footerText: "Trisha Group of Institutions",
  },
  HALL_TICKET_IMAGE: {
    templateName: "exam_hall_ticket_image_v1",
    headerFormat: "IMAGE" as const,
    bodyText: `Hello {{1}}!

Your official *Hall Ticket* image is attached above.

*Hall Ticket No:* {{2}}
*Venue:* {{3}}

Please present this Hall Ticket and a valid photo ID at the exam centre.

*Team Trisha*`,
    examples: ["Aarav Shetty", "DISHA26-KAT-100001", "Trisha Vidya College, Katapadi, Udupi"],
    footerText: "Trisha Group of Institutions",
  },
};

export function Msg91TemplateManager({
  onSelectDefault,
}: {
  onSelectDefault?: (
    stage: "CONFIRM" | "HALL_TICKET",
    tpl: { name: string; namespace: string }
  ) => void;
}) {
  const [templates, setTemplates] = React.useState<LiveMsg91Template[]>([]);
  const [configured, setConfigured] = React.useState(true);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const [showBuilder, setShowBuilder] = React.useState(false);
  const [previewTplName, setPreviewTplName] = React.useState<string | null>(null);
  const [templateSearch, setTemplateSearch] = React.useState("");

  // Builder state
  const [templateName, setTemplateName] = React.useState("");
  const [category, setCategory] = React.useState<"UTILITY" | "MARKETING">("UTILITY");
  const [language, setLanguage] = React.useState("en");
  const [headerFormat, setHeaderFormat] = React.useState<"NONE" | "DOCUMENT" | "IMAGE">("NONE");
  const [bodyText, setBodyText] = React.useState(STARTER_PRESETS.CONFIRM.bodyText);
  const [footerText, setFooterText] = React.useState("Trisha Group of Institutions");
  const [examples, setExamples] = React.useState<Record<number, string>>({
    1: "Aarav Shetty",
    2: "Trisha Vidya College, Katapadi, Udupi",
    3: "https://trishaedu.com/",
  });
  const [submitting, setSubmitting] = React.useState(false);

  const loadTemplates = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/msg91/templates", { cache: "no-store" });
      const data = (await res.json().catch(() => ({}))) as {
        configured?: boolean;
        templates?: LiveMsg91Template[];
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || "Could not load MSG91 templates.");
        return;
      }
      setConfigured(Boolean(data.configured));
      setTemplates(data.templates ?? []);
    } catch {
      setError("Network error while fetching templates from MSG91.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadTemplates();
  }, [loadTemplates]);

  // Detect {{1}}, {{2}}, ... placeholders used inside builder bodyText
  const detectedVarNums = React.useMemo(() => {
    const nums = [...bodyText.matchAll(/\{\{\s*(\d+)\s*\}\}/g)].map((m) => Number(m[1]));
    return Array.from(new Set(nums)).sort((a, b) => a - b);
  }, [bodyText]);

  const applyPreset = (key: keyof typeof STARTER_PRESETS) => {
    const p = STARTER_PRESETS[key];
    setTemplateName(p.templateName);
    setHeaderFormat(p.headerFormat);
    setBodyText(p.bodyText);
    setFooterText(p.footerText);
    const nextEx: Record<number, string> = {};
    p.examples.forEach((val, idx) => {
      nextEx[idx + 1] = val;
    });
    setExamples(nextEx);
    setError(null);
    setNotice(null);
  };

  const insertNextVar = (varNum: number) => {
    setBodyText((prev) => `${prev}${prev.endsWith(" ") || !prev ? "" : " "}{{${varNum}}}`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);

    try {
      const exampleValues = detectedVarNums.map((n) => (examples[n] || "").trim());
      const res = await fetch("/api/msg91/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          templateName,
          category,
          language,
          headerFormat,
          bodyText,
          footerText,
          exampleValues,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Failed to submit template.");
        return;
      }
      setNotice(
        `Template "${templateName}" submitted to MSG91 / Meta for approval! Refresh status below in a few minutes to track approval.`
      );
      setShowBuilder(false);
      await loadTemplates();
    } finally {
      setSubmitting(false);
    }
  };

  const previewTpl = templates.find((t) => t.name === previewTplName) ?? null;

  const filteredTemplates = React.useMemo(() => {
    const q = templateSearch.trim().toLowerCase();
    if (!q) return templates;
    return templates.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.language.toLowerCase().includes(q) ||
        t.status.toLowerCase().includes(q)
    );
  }, [templates, templateSearch]);

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2">
            <FileCheck2 className="h-5 w-5 text-gold-dark" />
            WhatsApp Templates &amp; Live Meta Approval Status
          </CardTitle>
          <CardDescription>
            View real approval status from MSG91, or create &amp; submit new templates directly to Meta for approval.
          </CardDescription>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadTemplates()}
            disabled={loading}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh Status
          </Button>
          <Button
            type="button"
            variant="gold"
            size="sm"
            disabled={!configured}
            onClick={() => {
              setShowBuilder((v) => !v);
              setError(null);
              setNotice(null);
            }}
          >
            {showBuilder ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            {showBuilder ? "Close Builder" : "Create New Template"}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-status-danger-bg px-4 py-3 text-sm text-status-danger">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
        {notice && (
          <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-status-success-bg px-4 py-3 text-sm text-status-success">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{notice}</span>
          </div>
        )}

        {/* Create & Submit New Template Builder */}
        {showBuilder && (
          <form
            onSubmit={handleSubmit}
            className="rounded-xl border-2 border-gold-border bg-gold-soft/40 p-5 space-y-5"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h4 className="font-serif text-base font-bold text-navy">
                  New WhatsApp Template (Submits Directly to Meta)
                </h4>
                <p className="text-xs text-slate-600">
                  Start from a preset or write your own plain-English message. Meta usually approves Utility templates in minutes to 24 hours.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="bg-white text-xs h-8"
                  onClick={() => applyPreset("CONFIRM")}
                >
                  Confirmation Preset
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="bg-white text-xs h-8"
                  onClick={() => applyPreset("HALL_TICKET_PDF")}
                >
                  Hall Ticket PDF Preset
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="bg-white text-xs h-8"
                  onClick={() => applyPreset("HALL_TICKET_IMAGE")}
                >
                  Hall Ticket Image Preset
                </Button>
              </div>
            </div>

            <div className="grid gap-5 lg:grid-cols-12">
              <div className="lg:col-span-7 space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Template Name (lowercase &amp; underscores)</Label>
                    <Input
                      required
                      className="font-code text-xs bg-white"
                      placeholder="exam_hall_ticket_2027"
                      value={templateName}
                      onChange={(e) =>
                        setTemplateName(
                          e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "_")
                        )
                      }
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1.5">
                      <Label className="text-xs">Category</Label>
                      <select
                        className="flex h-10 w-full rounded-md border border-[#D1D5DB] bg-white px-2 text-xs text-navy"
                        value={category}
                        onChange={(e) =>
                          setCategory(e.target.value as "UTILITY" | "MARKETING")
                        }
                      >
                        <option value="UTILITY">UTILITY</option>
                        <option value="MARKETING">MARKETING</option>
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Language</Label>
                      <select
                        className="flex h-10 w-full rounded-md border border-[#D1D5DB] bg-white px-2 text-xs text-navy"
                        value={language}
                        onChange={(e) => setLanguage(e.target.value)}
                      >
                        <option value="en">English (en)</option>
                        <option value="en_GB">English UK (en_GB)</option>
                        <option value="en_US">English US (en_US)</option>
                        <option value="kn">Kannada (kn)</option>
                        <option value="hi">Hindi (hi)</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">Attachment Header Type</Label>
                  <div className="flex flex-wrap gap-2">
                    {(["NONE", "DOCUMENT", "IMAGE"] as const).map((h) => (
                      <Button
                        key={h}
                        type="button"
                        size="sm"
                        variant={headerFormat === h ? "default" : "outline"}
                        className={headerFormat === h ? "" : "bg-white"}
                        onClick={() => setHeaderFormat(h)}
                      >
                        {h === "NONE"
                          ? "Text Only (Confirmation)"
                          : h === "DOCUMENT"
                          ? "PDF Document Header"
                          : "Image (PNG) Header"}
                      </Button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Label className="text-xs">Message Body</Label>
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="text-[11px] text-slate-500 flex items-center gap-1 mr-1">
                        <Sparkles className="h-3 w-3 text-gold-dark" /> Insert:
                      </span>
                      {[1, 2, 3, 4].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => insertNextVar(n)}
                          className="rounded-full border border-emerald-200 bg-white px-2 py-0.5 text-[11px] font-code font-medium text-status-success hover:bg-emerald-50"
                        >
                          + {`{{${n}}}`}
                        </button>
                      ))}
                    </div>
                  </div>
                  <textarea
                    required
                    rows={7}
                    className="w-full rounded-md border border-[#D1D5DB] bg-white px-3.5 py-2.5 text-sm leading-relaxed text-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                    value={bodyText}
                    onChange={(e) => setBodyText(e.target.value)}
                  />
                </div>

                {detectedVarNums.length > 0 && (
                  <div className="space-y-2 rounded-lg border border-[#E5E7EB] bg-white p-3.5">
                    <div className="text-xs font-semibold text-navy">
                      Sample Values (Required by Meta for Approval)
                    </div>
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      {detectedVarNums.map((n) => (
                        <div key={n} className="space-y-1">
                          <Label className="text-[11px] font-code text-slate-500">
                            Sample for {`{{${n}}}`}
                          </Label>
                          <Input
                            required
                            className="h-8 text-xs"
                            placeholder={`Example value for {{${n}}}`}
                            value={examples[n] ?? ""}
                            onChange={(e) =>
                              setExamples((p) => ({ ...p, [n]: e.target.value }))
                            }
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label className="text-xs">Footer Text (Optional, max 60 chars)</Label>
                  <Input
                    maxLength={60}
                    className="bg-white text-xs"
                    value={footerText}
                    onChange={(e) => setFooterText(e.target.value)}
                  />
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    className="bg-white"
                    onClick={() => setShowBuilder(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" variant="gold" disabled={submitting}>
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    {submitting
                      ? "Submitting to Meta..."
                      : "Submit to MSG91 / Meta for Approval"}
                  </Button>
                </div>
              </div>

              {/* Live Bubble Preview */}
              <div className="lg:col-span-5 space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Live WhatsApp Preview
                </div>
                <WhatsAppBubblePreview
                  title={templateName || "New Template Preview"}
                  bodyTemplate={normalizePositionalWaTags(bodyText)}
                  attachmentFormat={
                    headerFormat === "DOCUMENT"
                      ? "PDF"
                      : headerFormat === "IMAGE"
                      ? "IMAGE"
                      : "NONE"
                  }
                  variables={{
                    body_1: examples[1] || "{{1}}",
                    body_2: examples[2] || "{{2}}",
                    body_3: examples[3] || "{{3}}",
                    body_4: examples[4] || "{{4}}",
                  }}
                />
                {headerFormat !== "NONE" && (
                  <p className="text-[11px] text-slate-500">
                    ExamFlow automatically generates &amp; uploads a sample{" "}
                    {headerFormat === "DOCUMENT" ? "PDF" : "PNG"} to your Supabase{" "}
                    <code>hall-tickets</code> bucket for Meta&apos;s review.
                  </p>
                )}
              </div>
            </div>
          </form>
        )}

        {/* Live Templates Table */}
        {!configured ? (
          <div className="rounded-lg border border-dashed border-[#D1D5DB] bg-canvas/70 px-6 py-8 text-center text-sm text-slate-500">
            Save your MSG91 Auth Key and Integrated WhatsApp Number above first to view &amp; create templates.
          </div>
        ) : templates.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[#D1D5DB] bg-canvas/70 px-6 py-8 text-center text-sm text-slate-500">
            {loading ? "Loading templates from MSG91..." : "No templates found yet."}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Input
                placeholder="Search templates by name, language, or status..."
                value={templateSearch}
                onChange={(e) => setTemplateSearch(e.target.value)}
                className="h-9 max-w-sm text-xs"
              />
              <span className="text-xs text-slate-500">
                Showing {filteredTemplates.length} of {templates.length} templates
              </span>
            </div>

            <div className="max-h-[460px] overflow-auto rounded-lg border border-[#E5E7EB]">
              <table className="w-full text-xs">
                <thead className="sticky top-0 z-10 bg-navy text-white">
                  <tr>
                    <th className="px-3.5 py-2.5 text-left font-semibold">Template Name</th>
                    <th className="px-3.5 py-2.5 text-left font-semibold">Header</th>
                    <th className="px-3.5 py-2.5 text-left font-semibold">Language</th>
                    <th className="px-3.5 py-2.5 text-left font-semibold">Vars</th>
                    <th className="px-3.5 py-2.5 text-left font-semibold">Approval Status</th>
                    <th className="px-3.5 py-2.5 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB] bg-white">
                  {filteredTemplates.map((t) => {
                  const st = t.status.toLowerCase();
                  return (
                    <tr key={`${t.name}-${t.language}`}>
                      <td className="px-3.5 py-2.5 font-code font-semibold text-navy">
                        {t.name}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <Badge variant="outline" className="text-[10px]">
                          {t.headerFormat}
                        </Badge>
                      </td>
                      <td className="px-3.5 py-2.5 font-code text-slate-600">
                        {t.language}
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-600">
                        {t.variables.filter((v) => v.startsWith("body_")).length} body
                      </td>
                      <td className="px-3.5 py-2.5">
                        <div className="flex flex-col gap-1">
                          <Badge
                            variant={
                              st === "approved"
                                ? "success"
                                : st === "rejected"
                                ? "danger"
                                : "warning"
                            }
                            className="w-fit"
                          >
                            {t.status.toUpperCase()}
                          </Badge>
                          {t.rejectionReason && (
                            <span className="text-[11px] text-status-danger">
                              Reason: {t.rejectionReason}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3.5 py-2.5 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          {onSelectDefault && st === "approved" && (
                            <>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-7 px-2 text-[11px]"
                                onClick={() =>
                                  onSelectDefault("CONFIRM", {
                                    name: t.name,
                                    namespace: t.namespace,
                                  })
                                }
                              >
                                Set Stage 1
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-7 px-2 text-[11px]"
                                onClick={() =>
                                  onSelectDefault("HALL_TICKET", {
                                    name: t.name,
                                    namespace: t.namespace,
                                  })
                                }
                              >
                                Set Stage 2
                              </Button>
                            </>
                          )}
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-xs"
                            onClick={() =>
                              setPreviewTplName((prev) =>
                                prev === t.name ? null : t.name
                              )
                            }
                          >
                            <Eye className="h-3.5 w-3.5" />
                            {previewTplName === t.name ? "Hide" : "View"}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                  })}
                  {filteredTemplates.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                        No templates match &ldquo;{templateSearch}&rdquo;.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Instant Preview Modal (never buried below ~230 rows!) */}
        {previewTpl && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-[1px]"
            role="dialog"
            aria-modal="true"
            onClick={() => setPreviewTplName(null)}
          >
            <div
              className="w-full max-w-md rounded-xl border border-[#E5E7EB] bg-white p-4 shadow-elevated space-y-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-code text-sm font-bold text-navy truncate">
                    {previewTpl.name}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {previewTpl.language} &middot; {previewTpl.headerFormat} &middot;{" "}
                    {previewTpl.status.toUpperCase()}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewTplName(null)}
                  className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-navy"
                  aria-label="Close preview"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <WhatsAppBubblePreview
                title={`${previewTpl.name} (${previewTpl.status.toUpperCase()})`}
                bodyTemplate={normalizePositionalWaTags(previewTpl.bodyText)}
                attachmentFormat={
                  previewTpl.headerFormat === "DOCUMENT"
                    ? "PDF"
                    : previewTpl.headerFormat === "IMAGE"
                    ? "IMAGE"
                    : "NONE"
                }
                variables={{
                  body_1: "Aarav Shetty",
                  body_2:
                    previewTpl.headerFormat === "NONE"
                      ? "Trisha Vidya College, Katapadi"
                      : "DISHA26-KAT-100001",
                  body_3:
                    previewTpl.headerFormat === "NONE"
                      ? "https://trishaedu.com/"
                      : "Trisha Vidya College, Katapadi",
                  body_4: "Carry photo ID.",
                }}
              />
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
