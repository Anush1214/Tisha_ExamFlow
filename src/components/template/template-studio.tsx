"use client";

import * as React from "react";
import Link from "next/link";
import {
  Upload,
  Save,
  FileDown,
  Plus,
  Trash2,
  QrCode,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  Code2,
  Layers,
  Eye,
  FileText,
  Image as ImageIcon,
  MessageSquareText,
  RefreshCw,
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
  DEFAULT_HTML_TEMPLATE,
  DEFAULT_TEMPLATE_FIELDS,
  DISHA_TEMPLATE_FIELDS,
  PLACEHOLDER_FIELDS,
  type TemplateFieldConfig,
} from "@/lib/template-defaults";
import {
  PdfCanvasBackdrop,
  type PdfPageDimensions,
} from "@/components/template/pdf-canvas-backdrop";

interface TemplateStudioProps {
  examId: string;
  examTitle: string;
  initialMode: "PDF_OVERLAY" | "HTML";
  initialOutputFormat: "PDF" | "IMAGE";
  initialIncludeQr: boolean;
  initialAssetUrl: string | null;
  initialFields: TemplateFieldConfig[];
  initialHtmlTemplate: string;
}

const A4_REF_WIDTH_PT = 595.28;

const SAMPLE_PREVIEW_TEXT: Record<string, string> = {
  hall_ticket_no: "DISHA26-KAT-100001",
  student_name: "Aarav Shetty",
  parent_phone: "+91 97405 51602",
  student_phone: "+91 97385 29738",
  email: "aarav.shetty@example.com",
  district: "Udupi",
  centre: "Katapadi / Udupi",
  venue: "Trisha Vidya College, SVS Campus, Katapadi",
  class: "10th Standard",
  school: "SVS Vidya High School",
  exam_date: "Sun, 27 Dec 2026",
  reporting_time: "09:00 AM",
  custom_1: "Session A",
  custom_2: "Room 204",
  qr_code: "QR",
};

export function TemplateStudio({
  examId,
  examTitle,
  initialMode,
  initialOutputFormat,
  initialIncludeQr,
  initialAssetUrl,
  initialFields,
  initialHtmlTemplate,
}: TemplateStudioProps) {
  const [mode, setMode] = React.useState<"PDF_OVERLAY" | "HTML">(initialMode);
  const [outputFormat, setOutputFormat] = React.useState<"PDF" | "IMAGE">(
    initialOutputFormat
  );
  const [includeQrCode, setIncludeQrCode] = React.useState<boolean>(initialIncludeQr);
  const [assetUrl, setAssetUrl] = React.useState<string | null>(initialAssetUrl);
  const [fields, setFields] = React.useState<TemplateFieldConfig[]>(
    initialFields.length > 0 ? initialFields : DEFAULT_TEMPLATE_FIELDS
  );
  const [selectedId, setSelectedId] = React.useState<string | null>(
    fields[0]?.id ?? null
  );
  const [htmlTemplate, setHtmlTemplate] = React.useState(
    initialHtmlTemplate || DEFAULT_HTML_TEMPLATE
  );
  const [saving, setSaving] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const [previewing, setPreviewing] = React.useState(false);
  const [inlinePreviewUrl, setInlinePreviewUrl] = React.useState<string | null>(null);
  const [inlinePreviewType, setInlinePreviewType] = React.useState<"PDF" | "IMAGE">(
    initialOutputFormat
  );
  const [feedback, setFeedback] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const canvasRef = React.useRef<HTMLDivElement>(null);
  const dragRef = React.useRef<{ id: string } | null>(null);
  const autoDetectNextRef = React.useRef<boolean>(false);
  const [pageDims, setPageDims] = React.useState<PdfPageDimensions>({
    widthPt: 595.28,
    heightPt: 841.89,
  });
  const [canvasWidthPx, setCanvasWidthPx] = React.useState<number>(620);

  const selectedField = fields.find((f) => f.id === selectedId) ?? null;

  const handleAutoDetectFields = React.useCallback((detected: TemplateFieldConfig[]) => {
    if (!autoDetectNextRef.current || detected.length === 0) return;
    autoDetectNextRef.current = false;
    setFields(detected);
    setSelectedId(detected[0]?.id ?? null);
    setFeedback({
      type: "success",
      text: `Auto-detected ${detected.filter((f) => f.key !== "qr_code").length} blank fields directly from your uploaded template! Check 'Render Live Preview' below and adjust only if needed.`,
    });
  }, []);

  // Keep true 1:1 visual PDF point-to-pixel scale as the browser resizes
  React.useEffect(() => {
    const el = canvasRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const update = () => {
      const w = el.getBoundingClientRect().width;
      if (w > 100) setCanvasWidthPx(w);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [mode, assetUrl]);

  const handlePageDimensions = React.useCallback((dims: PdfPageDimensions) => {
    setPageDims((prev) =>
      Math.abs(prev.widthPt - dims.widthPt) < 0.5 &&
      Math.abs(prev.heightPt - dims.heightPt) < 0.5
        ? prev
        : dims
    );
  }, []);

  const ptToPxScale = canvasWidthPx / (pageDims.widthPt || 595.28);

  React.useEffect(() => {
    return () => {
      if (inlinePreviewUrl) URL.revokeObjectURL(inlinePreviewUrl);
    };
  }, [inlinePreviewUrl]);

  const updateField = (id: string, patch: Partial<TemplateFieldConfig>) => {
    setFields((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  };

  const addField = (key: string, label: string) => {
    const newField: TemplateFieldConfig = {
      id: `${key}-${Date.now()}`,
      key,
      label,
      xPct: key === "qr_code" ? 72 : 12,
      yPct: 20,
      fontSize: 12,
      fontWeight: key === "hall_ticket_no" || key === "student_name" ? "bold" : "regular",
      color: key === "hall_ticket_no" ? "#D98218" : "#0B1F3A",
      align: "left",
      maxWidthPct: 48,
      sizePct: key === "qr_code" ? 18 : undefined,
    };
    setFields((prev) => [...prev, newField]);
    setSelectedId(newField.id);
  };

  const removeField = (id: string) => {
    setFields((prev) => prev.filter((f) => f.id !== id));
    if (selectedId === id) setSelectedId(null);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const xPct = Math.max(0, Math.min(96, ((e.clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(0, Math.min(96, ((e.clientY - rect.top) / rect.height) * 100));
    updateField(dragRef.current.id, {
      xPct: Number(xPct.toFixed(1)),
      yPct: Number(yPct.toFixed(1)),
    });
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`/api/exams/${examId}/template/upload`, {
        method: "POST",
        body: fd,
      });
      const data = (await res.json().catch(() => ({}))) as {
        templateAssetUrl?: string;
        error?: string;
      };
      if (!res.ok || !data.templateAssetUrl) {
        setFeedback({ type: "error", text: data.error || "Upload failed." });
        return;
      }
      autoDetectNextRef.current = file.type === "application/pdf";
      setAssetUrl(data.templateAssetUrl);
      setMode("PDF_OVERLAY");
      setFeedback({
        type: "success",
        text:
          file.type === "application/pdf"
            ? "Template uploaded! Automatically detecting blank field positions..."
            : "Image template uploaded! Canvas matched to exact image dimensions.",
      });
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/exams/${examId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          templateMode: mode,
          hallTicketFormat: outputFormat,
          includeQrCode,
          templateAssetUrl: assetUrl,
          templateFieldsJson: fields,
          htmlTemplate,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Failed to save template." });
        return;
      }
      setFeedback({
        type: "success",
        text: `Saved (${outputFormat} format • QR ${includeQrCode ? "Enabled" : "Disabled"}).`,
      });
    } finally {
      setSaving(false);
    }
  };

  const generateLivePreview = React.useCallback(
    async (openInTab = false) => {
      setPreviewing(true);
      setFeedback(null);
      try {
        const res = await fetch(`/api/exams/${examId}/template/preview`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode,
            outputFormat,
            includeQrCode,
            templateAssetUrl: assetUrl,
            templateFields: fields,
            htmlTemplate,
          }),
        });
        if (!res.ok) {
          const err = (await res.json().catch(() => ({}))) as { error?: string };
          setFeedback({ type: "error", text: err.error || "Sample preview failed." });
          return;
        }
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        if (openInTab) {
          window.open(url, "_blank", "noopener,noreferrer");
          setTimeout(() => URL.revokeObjectURL(url), 60000);
        } else {
          setInlinePreviewUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev);
            return url;
          });
          setInlinePreviewType(outputFormat);
        }
      } finally {
        setPreviewing(false);
      }
    },
    [assetUrl, examId, fields, htmlTemplate, includeQrCode, mode, outputFormat]
  );

  const isPdfAsset =
    Boolean(assetUrl) &&
    (assetUrl!.startsWith("data:application/pdf") ||
      assetUrl!.toLowerCase().includes(".pdf"));

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <Card>
        <CardContent className="p-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <Button asChild variant="outline" size="sm">
              <Link href={`/exams/${examId}`}>
                <ArrowLeft className="h-3.5 w-3.5" /> Back
              </Link>
            </Button>
            <div>
              <div className="font-serif text-base font-bold text-navy">{examTitle}</div>
              <div className="text-xs text-slate-500">
                Design layout, choose PDF or Image output, toggle QR code, and inspect live preview.
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <Button asChild variant="outline" size="sm">
              <Link href={`/exams/${examId}/messages`}>
                <MessageSquareText className="h-3.5 w-3.5 text-gold-dark" />
                Messages
              </Link>
            </Button>
            <Button
              type="button"
              variant={mode === "PDF_OVERLAY" ? "default" : "outline"}
              size="sm"
              onClick={() => setMode("PDF_OVERLAY")}
            >
              <Layers className="h-3.5 w-3.5" /> Visual Overlay
            </Button>
            <Button
              type="button"
              variant={mode === "HTML" ? "default" : "outline"}
              size="sm"
              onClick={() => setMode("HTML")}
            >
              <Code2 className="h-3.5 w-3.5" /> HTML Template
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
              Save Template
            </Button>
          </div>
        </CardContent>

        {/* Output Format & Optional QR Controls */}
        <CardContent className="px-4 py-3 border-t border-[#E5E7EB] bg-canvas/60 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Send Format:
              </span>
              <div className="inline-flex rounded-md border border-[#D1D5DB] bg-white p-0.5">
                <button
                  type="button"
                  onClick={() => setOutputFormat("PDF")}
                  className={`inline-flex items-center gap-1.5 rounded px-3 py-1 text-xs font-semibold transition-colors ${
                    outputFormat === "PDF"
                      ? "bg-navy text-white"
                      : "text-slate-600 hover:text-navy"
                  }`}
                >
                  <FileText className="h-3.5 w-3.5" /> PDF Document
                </button>
                <button
                  type="button"
                  onClick={() => setOutputFormat("IMAGE")}
                  className={`inline-flex items-center gap-1.5 rounded px-3 py-1 text-xs font-semibold transition-colors ${
                    outputFormat === "IMAGE"
                      ? "bg-navy text-white"
                      : "text-slate-600 hover:text-navy"
                  }`}
                >
                  <ImageIcon className="h-3.5 w-3.5" /> Image (PNG)
                </button>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 rounded-md border border-[#D1D5DB] bg-white px-3 py-1.5 text-xs font-semibold text-navy cursor-pointer">
              <input
                type="checkbox"
                checked={includeQrCode}
                onChange={(e) => setIncludeQrCode(e.target.checked)}
                className="rounded border-slate-300"
              />
              <QrCode className="h-3.5 w-3.5 text-gold-dark" />
              Include QR Code on Hall Ticket
              <Badge variant={includeQrCode ? "success" : "outline"} className="ml-1 text-[10px]">
                {includeQrCode ? "ON" : "OFF"}
              </Badge>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => void generateLivePreview(false)}
              disabled={previewing}
            >
              {previewing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Eye className="h-3.5 w-3.5" />
              )}
              Preview Inline
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void generateLivePreview(true)}
              disabled={previewing}
            >
              <FileDown className="h-3.5 w-3.5" />
              Open Sample {outputFormat === "IMAGE" ? "PNG" : "PDF"}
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

      {outputFormat === "IMAGE" && isPdfAsset && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-status-warning-bg px-4 py-3 text-xs text-status-warning">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            You selected <strong>Image (PNG)</strong> delivery with a PDF background uploaded.
            For custom overlay PNG output, upload a <strong>PNG/JPEG</strong> template (otherwise ExamFlow will render the crisp built-in Trisha A4 Admit Card PNG).
          </span>
        </div>
      )}

      {mode === "PDF_OVERLAY" ? (
        <div className="space-y-5">
          {/* Prominent Upload Hall Ticket Template Card */}
          <Card className={assetUrl ? "border-emerald-200 bg-emerald-50/30" : "border-2 border-dashed border-gold bg-gold-soft/50"}>
            <CardContent className="p-5 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="flex items-start gap-3.5 min-w-0">
                <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${assetUrl ? "bg-status-success text-white" : "bg-gold text-white"}`}>
                  {assetUrl ? <CheckCircle2 className="h-5 w-5" /> : <Upload className="h-5 w-5" />}
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="font-serif text-base font-bold text-navy">
                    {assetUrl
                      ? "Custom Hall Ticket Template Uploaded"
                      : "Step 1: Upload Your Blank Hall Ticket Template"}
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {assetUrl
                      ? `Active ${isPdfAsset ? "PDF" : "Image"} template is loaded on the canvas below. Student details will be stamped directly inside your template's blank boxes.`
                      : "Upload your college's blank Hall Ticket (PDF, PNG, or JPG — e.g., DISHA SSLC or PUC template). Student details & optional QR will be filled directly onto it."}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-md bg-gold px-4 text-sm font-semibold text-white shadow-sm hover:bg-gold-hover transition-colors">
                  {uploading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="h-4 w-4" />
                  )}
                  {uploading
                    ? "Uploading..."
                    : assetUrl
                    ? "Replace Template (PDF/PNG)"
                    : "Upload Hall Ticket Template"}
                  <input
                    type="file"
                    accept="application/pdf,image/png,image/jpeg"
                    onChange={handleUpload}
                    className="hidden"
                  />
                </label>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-10 bg-white"
                  onClick={() => {
                    if (isPdfAsset && assetUrl) {
                      autoDetectNextRef.current = true;
                      const prev = assetUrl;
                      setAssetUrl(null);
                      setTimeout(() => setAssetUrl(prev), 30);
                    } else {
                      setFields(DISHA_TEMPLATE_FIELDS.map((f) => ({ ...f })));
                      setSelectedId(DISHA_TEMPLATE_FIELDS[0]?.id ?? null);
                      setFeedback({
                        type: "success",
                        text: "Applied DISHA table layout preset. Click 'Render Live Preview' to inspect.",
                      });
                    }
                  }}
                >
                  Auto-Detect Fields
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-10 bg-white"
                  onClick={() => {
                    setFields(DISHA_TEMPLATE_FIELDS.map((f) => ({ ...f })));
                    setSelectedId(DISHA_TEMPLATE_FIELDS[0]?.id ?? null);
                    setFeedback({
                      type: "success",
                      text: "Applied DISHA SSLC / PUC table layout! Click 'Render Live Preview' to inspect exact alignment, then 'Save Template'.",
                    });
                  }}
                >
                  DISHA Preset
                </Button>

                {assetUrl && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-10 text-status-danger hover:bg-status-danger-bg"
                    onClick={() => {
                      setAssetUrl(null);
                      setFeedback({
                        type: "success",
                        text: "Removed custom template. Using built-in Trisha A4 Admit Card until you upload another.",
                      });
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                    Remove
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

        <div className="grid gap-5 xl:grid-cols-12">
          {/* Canvas Column */}
          <Card className="xl:col-span-8">
            <CardHeader className="flex flex-row items-center justify-between pb-3 gap-3">
              <div>
                <CardTitle>Drag-and-Drop Overlay Canvas (1:1 Exact PDF Scale)</CardTitle>
                <CardDescription>
                  Rendered edge-to-edge with zero browser margins. Long names &amp; addresses auto-fit cleanly when generating PDFs.
                </CardDescription>
              </div>
              <Badge variant="outline" className="font-code text-[11px] shrink-0">
                {Math.round(pageDims.widthPt)} &times; {Math.round(pageDims.heightPt)} pt
              </Badge>
            </CardHeader>
            <CardContent>
              <div
                ref={canvasRef}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerLeave={handlePointerUp}
                style={{ aspectRatio: `${pageDims.widthPt} / ${pageDims.heightPt}` }}
                className="relative mx-auto w-full max-w-[660px] rounded-md border border-[#CBD5E1] bg-white shadow-card overflow-hidden select-none touch-none"
              >
                {assetUrl ? (
                  isPdfAsset ? (
                    <PdfCanvasBackdrop
                      assetUrl={assetUrl}
                      onPageDimensions={handlePageDimensions}
                      onAutoDetectFields={handleAutoDetectFields}
                    />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={assetUrl}
                      alt="Uploaded Hall Ticket Template"
                      onLoad={(e) => {
                        const img = e.currentTarget;
                        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                          handlePageDimensions({
                            widthPt: A4_REF_WIDTH_PT,
                            heightPt:
                              A4_REF_WIDTH_PT * (img.naturalHeight / img.naturalWidth),
                          });
                        }
                      }}
                      className="pointer-events-none block h-full w-full object-fill"
                    />
                  )
                ) : (
                  <div className="pointer-events-none flex h-full flex-col justify-between p-6 text-slate-300 bg-academic-grid">
                    <div className="border-b-2 border-navy/15 pb-3">
                      <div className="text-[10px] font-bold uppercase tracking-widest text-gold/70">
                        Default Trisha A4 Preview (Upload a blank PDF/PNG anytime)
                      </div>
                      <div className="font-serif text-lg font-bold text-navy/30">
                        {examTitle}
                      </div>
                    </div>
                    <div className="text-center text-xs text-slate-400">
                      Drag fields freely &middot; Click &ldquo;Preview Inline&rdquo; below to inspect final output
                    </div>
                  </div>
                )}

                {fields.map((field) => {
                  const isSelected = selectedId === field.id;
                  const isQr = field.key === "qr_code";
                  const qrDisabled = isQr && !includeQrCode;

                  return (
                    <div
                      key={field.id}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setSelectedId(field.id);
                        dragRef.current = { id: field.id };
                      }}
                      style={{
                        left: `${field.xPct}%`,
                        top: `${field.yPct}%`,
                        width: isQr ? `${field.sizePct ?? 18}%` : undefined,
                        maxWidth: isQr ? undefined : `${field.maxWidthPct ?? 55}%`,
                        color: field.color,
                        fontSize: isQr ? undefined : `${(field.fontSize || 12) * ptToPxScale}px`,
                        lineHeight: isQr ? undefined : 1.25,
                        fontWeight: field.fontWeight === "bold" ? 700 : 400,
                      }}
                      className={`absolute cursor-move rounded-sm transition-shadow ${
                        qrDisabled ? "opacity-35 grayscale" : ""
                      } ${
                        isSelected
                          ? "ring-2 ring-gold bg-gold-soft/75 shadow-md z-20"
                          : "border border-dashed border-navy/35 bg-white/55 hover:border-gold z-10"
                      }`}
                    >
                      {isQr ? (
                        <div className="aspect-square w-full flex flex-col items-center justify-center border border-navy/40 bg-white text-navy p-1">
                          <QrCode className="h-3/4 w-3/4" />
                          <span className="text-[8px] font-bold">
                            {includeQrCode ? "QR" : "OFF"}
                          </span>
                        </div>
                      ) : (
                        <span className="block break-words px-0.5">
                          {SAMPLE_PREVIEW_TEXT[field.key] ?? `{{${field.key}}}`}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Properties Sidebar */}
          <div className="xl:col-span-4 space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Add Placeholders</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-1.5">
                {PLACEHOLDER_FIELDS.map((pf) => (
                  <Button
                    key={pf.key}
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => addField(pf.key, pf.label)}
                    className="text-xs h-8"
                  >
                    <Plus className="h-3 w-3 text-gold-dark" />
                    {pf.label}
                  </Button>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">Field Styling</CardTitle>
                  {selectedField && (
                    <Badge variant="gold" className="font-code text-[10px]">
                      {`{{${selectedField.key}}}`}
                    </Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {!selectedField ? (
                  <p className="text-xs text-slate-500">
                    Click any field on the A4 canvas to edit its position, font, color, or alignment.
                  </p>
                ) : (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label className="text-xs">X Pos (%)</Label>
                        <Input
                          type="number"
                          step="0.5"
                          value={selectedField.xPct}
                          onChange={(e) =>
                            updateField(selectedField.id, { xPct: Number(e.target.value) || 0 })
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Y Pos (%)</Label>
                        <Input
                          type="number"
                          step="0.5"
                          value={selectedField.yPct}
                          onChange={(e) =>
                            updateField(selectedField.id, { yPct: Number(e.target.value) || 0 })
                          }
                        />
                      </div>
                    </div>

                    {selectedField.key === "qr_code" ? (
                      <div className="space-y-1">
                        <Label className="text-xs">QR Size (% of page width)</Label>
                        <Input
                          type="number"
                          min={8}
                          max={40}
                          value={selectedField.sizePct ?? 18}
                          onChange={(e) =>
                            updateField(selectedField.id, {
                              sizePct: Number(e.target.value) || 18,
                            })
                          }
                        />
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <Label className="text-xs">Font Size (pt)</Label>
                            <Input
                              type="number"
                              min={6}
                              max={42}
                              value={selectedField.fontSize}
                              onChange={(e) =>
                                updateField(selectedField.id, {
                                  fontSize: Number(e.target.value) || 12,
                                })
                              }
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">Weight</Label>
                            <select
                              className="flex h-10 w-full rounded-md border border-[#D1D5DB] bg-white px-2 text-xs text-navy"
                              value={selectedField.fontWeight}
                              onChange={(e) =>
                                updateField(selectedField.id, {
                                  fontWeight: e.target.value as "regular" | "bold",
                                })
                              }
                            >
                              <option value="regular">Regular</option>
                              <option value="bold">Bold</option>
                            </select>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <Label className="text-xs">Color</Label>
                            <Input
                              type="color"
                              className="h-10 p-1"
                              value={selectedField.color}
                              onChange={(e) =>
                                updateField(selectedField.id, { color: e.target.value })
                              }
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">Alignment</Label>
                            <select
                              className="flex h-10 w-full rounded-md border border-[#D1D5DB] bg-white px-2 text-xs text-navy"
                              value={selectedField.align}
                              onChange={(e) =>
                                updateField(selectedField.id, {
                                  align: e.target.value as "left" | "center" | "right",
                                })
                              }
                            >
                              <option value="left">Left</option>
                              <option value="center">Center</option>
                              <option value="right">Right</option>
                            </select>
                          </div>
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Max Width (%)</Label>
                          <Input
                            type="number"
                            min={10}
                            max={95}
                            value={selectedField.maxWidthPct ?? 60}
                            onChange={(e) =>
                              updateField(selectedField.id, {
                                maxWidthPct: Number(e.target.value) || 60,
                              })
                            }
                          />
                        </div>
                      </>
                    )}

                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="w-full text-status-danger hover:bg-status-danger-bg"
                      onClick={() => removeField(selectedField.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Remove Field
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
        </div>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Mode B — HTML/CSS Admit Card Template (Handlebars)</CardTitle>
            <CardDescription>
              Use <code>{"{{#if include_qr}}...{{/if}}"}</code> to honor the optional QR toggle.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-5 lg:grid-cols-2">
            <textarea
              rows={24}
              value={htmlTemplate}
              onChange={(e) => setHtmlTemplate(e.target.value)}
              className="w-full rounded-md border border-[#D1D5DB] bg-navy-950 p-3 font-code text-xs text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
            />
            <div className="rounded-lg border border-[#E5E7EB] bg-white overflow-hidden">
              <div className="border-b border-[#E5E7EB] bg-canvas px-3 py-2 text-xs font-semibold text-navy">
                Live HTML Preview
              </div>
              <iframe
                title="HTML Admit Card Preview"
                srcDoc={htmlTemplate
                  .replace(
                    /\{\{#if include_qr\}\}[\s\S]*?\{\{\/if\}\}/g,
                    includeQrCode
                      ? '<div class="qr-box"><svg width="96" height="96" viewBox="0 0 96 96" xmlns="http://www.w3.org/2000/svg"><rect width="96" height="96" fill="#fff" stroke="#0B1F3A" stroke-width="2"/><rect x="8" y="8" width="24" height="24" fill="#0B1F3A"/><rect x="13" y="13" width="14" height="14" fill="#fff"/><rect x="16" y="16" width="8" height="8" fill="#0B1F3A"/><rect x="64" y="8" width="24" height="24" fill="#0B1F3A"/><rect x="69" y="13" width="14" height="14" fill="#fff"/><rect x="72" y="16" width="8" height="8" fill="#0B1F3A"/><rect x="8" y="64" width="24" height="24" fill="#0B1F3A"/><rect x="13" y="69" width="14" height="14" fill="#fff"/><rect x="16" y="72" width="8" height="8" fill="#0B1F3A"/><rect x="40" y="12" width="8" height="8" fill="#0B1F3A"/><rect x="40" y="40" width="16" height="16" fill="#0B1F3A"/><rect x="64" y="64" width="10" height="10" fill="#0B1F3A"/><rect x="78" y="78" width="10" height="10" fill="#0B1F3A"/></svg><div style="font-size:9px;color:#64748B;margin-top:4px;font-weight:600;">GATE QR</div></div>'
                      : ""
                  )
                  .replace(/\{\{hall_ticket_no\}\}/g, "DISHA26-KAT-100001")
                  .replace(/\{\{student_name\}\}/g, "Aarav Shetty")
                  .replace(/\{\{exam_title\}\}/g, examTitle)
                  .replace(/\{\{institution_name\}\}/g, "Trisha Group of Institutions")
                  .replace(/\{\{campus\}\}/g, "Katapadi / Udupi")
                  .replace(/\{\{class\}\}/g, "10th Standard")
                  .replace(/\{\{school\}\}/g, "SVS Vidya High School")
                  .replace(/\{\{exam_date\}\}/g, "Sun, 27 Dec 2026")
                  .replace(/\{\{reporting_time\}\}/g, "09:00 AM")
                  .replace(/\{\{centre\}\}/g, "Katapadi / Udupi")
                  .replace(/\{\{venue\}\}/g, "Trisha Vidya College, Katapadi")
                  .replace(/\{\{helpline\}\}/g, "+91 97385 29738")
                  .replace(/\{\{student_phone\}\}/g, "919738529738")
                  .replace(/\{\{institution_address\}\}/g, "SVS Campus, Mattu Road, Katapadi, Udupi")}
                className="h-[540px] w-full border-0"
                sandbox=""
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Inline Live Rendered Hall Ticket Preview Section */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Eye className="h-5 w-5 text-gold-dark" />
              Actual Hall Ticket Output Preview ({outputFormat === "IMAGE" ? "PNG Image" : "PDF Document"})
            </CardTitle>
            <CardDescription>
              Renders the exact file candidates will receive using your first valid student (or sample data) with QR{" "}
              <strong>{includeQrCode ? "enabled" : "disabled"}</strong>.
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="default"
            size="sm"
            onClick={() => void generateLivePreview(false)}
            disabled={previewing}
          >
            {previewing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            {inlinePreviewUrl ? "Refresh Preview" : "Render Live Preview"}
          </Button>
        </CardHeader>
        <CardContent>
          {!inlinePreviewUrl ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[#CBD5E1] bg-canvas/70 py-14 text-center space-y-3">
              <Eye className="h-10 w-10 text-gold-dark/70" />
              <div className="text-sm font-medium text-navy">
                Click &ldquo;Render Live Preview&rdquo; to inspect the exact {outputFormat === "IMAGE" ? "PNG image" : "PDF document"}.
              </div>
              <p className="text-xs text-slate-500">
                Verify text alignment, font sizing, and optional QR placement before sending to students.
              </p>
            </div>
          ) : inlinePreviewType === "IMAGE" ? (
            <div className="flex justify-center rounded-lg border border-[#E5E7EB] bg-canvas p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={inlinePreviewUrl}
                alt="Rendered Hall Ticket PNG Preview"
                className="max-h-[780px] w-auto rounded border border-[#E5E7EB] shadow-card"
              />
            </div>
          ) : (
            <iframe
              title="Rendered Hall Ticket PDF Preview"
              src={`${inlinePreviewUrl}#toolbar=0&navpanes=0`}
              className="h-[720px] w-full rounded-lg border border-[#E5E7EB] bg-white"
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
