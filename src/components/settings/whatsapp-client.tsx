"use client";

import * as React from "react";
import {
  Save,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  KeyRound,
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
  Msg91TemplateManager,
  type LiveMsg91Template,
} from "@/components/settings/msg91-template-manager";

interface Msg91FormState {
  hasMsg91AuthKey: boolean;
  msg91IntegratedNumber: string;
  defaultConfirmTemplateName: string;
  defaultConfirmNamespace: string;
  defaultHallTicketTemplateName: string;
  defaultHallTicketNamespace: string;
}

export function WhatsAppClient({ initial }: { initial: Msg91FormState }) {
  const [form, setForm] = React.useState(initial);
  const [newAuthKey, setNewAuthKey] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [manualMode, setManualMode] = React.useState(false);
  const [liveTemplates, setLiveTemplates] = React.useState<LiveMsg91Template[]>([]);
  const [loadingTpls, setLoadingTpls] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const fetchLiveTemplates = React.useCallback(async () => {
    setLoadingTpls(true);
    try {
      const res = await fetch("/api/msg91/templates", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json().catch(() => ({}))) as {
        templates?: LiveMsg91Template[];
      };
      setLiveTemplates(data.templates ?? []);
    } finally {
      setLoadingTpls(false);
    }
  }, []);

  React.useEffect(() => {
    if (initial.hasMsg91AuthKey && initial.msg91IntegratedNumber) {
      void fetchLiveTemplates();
    }
  }, [fetchLiveTemplates, initial.hasMsg91AuthKey, initial.msg91IntegratedNumber]);

  const applyTemplateAsDefault = (
    stage: "CONFIRM" | "HALL_TICKET",
    tpl: { name: string; namespace: string }
  ) => {
    if (stage === "CONFIRM") {
      setForm((p) => ({
        ...p,
        defaultConfirmTemplateName: tpl.name,
        defaultConfirmNamespace: tpl.namespace,
      }));
    } else {
      setForm((p) => ({
        ...p,
        defaultHallTicketTemplateName: tpl.name,
        defaultHallTicketNamespace: tpl.namespace,
      }));
    }
    setFeedback({
      type: "success",
      text: `Selected "${tpl.name}" (namespace auto-filled). Click "Save MSG91 Configuration" to apply.`,
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          msg91AuthKey: newAuthKey.trim() || undefined,
          msg91IntegratedNumber: form.msg91IntegratedNumber,
          defaultConfirmTemplateName: form.defaultConfirmTemplateName,
          defaultConfirmNamespace: form.defaultConfirmNamespace,
          defaultHallTicketTemplateName: form.defaultHallTicketTemplateName,
          defaultHallTicketNamespace: form.defaultHallTicketNamespace,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        hasMsg91AuthKey?: boolean;
      };
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Failed to save MSG91 config." });
        return;
      }
      setForm((p) => ({
        ...p,
        hasMsg91AuthKey: data.hasMsg91AuthKey ?? p.hasMsg91AuthKey,
      }));
      setNewAuthKey("");
      setFeedback({
        type: "success",
        text: "MSG91 WhatsApp configuration encrypted and saved.",
      });
      void fetchLiveTemplates();
    } catch {
      setFeedback({ type: "error", text: "Network error while saving MSG91 settings." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
    <form onSubmit={handleSave} className="space-y-6">
      {feedback && (
        <div
          className={`flex items-center gap-2.5 rounded-lg border px-4 py-3 text-sm ${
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

      {/* Credentials Card */}
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-gold-dark" />
              MSG91 WhatsApp Business API v5 Vault
            </CardTitle>
            <CardDescription>
              Auth key is encrypted at rest using AES-256-GCM and never returned to the browser.
            </CardDescription>
          </div>
          <Badge variant={form.hasMsg91AuthKey ? "success" : "warning"}>
            {form.hasMsg91AuthKey ? "Key Stored (Encrypted)" : "Not Configured"}
          </Badge>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="msg91-key">
              MSG91 Auth Key {form.hasMsg91AuthKey && "(leave blank to keep current)"}
            </Label>
            <Input
              id="msg91-key"
              type="password"
              placeholder={form.hasMsg91AuthKey ? "••••••••••••" : "Paste your MSG91 authkey"}
              value={newAuthKey}
              onChange={(e) => setNewAuthKey(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="msg91-num">Integrated WhatsApp Number (with 91)</Label>
            <Input
              id="msg91-num"
              className="font-code"
              placeholder="919738529738"
              value={form.msg91IntegratedNumber}
              onChange={(e) =>
                setForm((p) => ({ ...p, msg91IntegratedNumber: e.target.value }))
              }
            />
          </div>
        </CardContent>
      </Card>

      {/* Stage 1 & Stage 2 Templates — Auto-Fetched Dropdowns (zero copy/paste!) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-600">
          Pick directly from your approved MSG91 templates — both <strong>Template Name</strong> and <strong>Namespace</strong> auto-fill automatically!
        </p>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 text-xs"
            onClick={() => void fetchLiveTemplates()}
            disabled={loadingTpls || !form.hasMsg91AuthKey}
          >
            <RefreshCw className={`h-3 w-3 ${loadingTpls ? "animate-spin" : ""}`} />
            Sync Templates
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 text-xs text-slate-500"
            onClick={() => setManualMode((v) => !v)}
          >
            {manualMode ? "Use Dropdowns" : "Manual Entry"}
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <Badge variant="info" className="w-fit mb-1">Stage 1 — Text Utility</Badge>
            <CardTitle>Registration Confirmation Template</CardTitle>
            <CardDescription>
              Triggered automatically on new Google Form rows. Language &amp; variable counts auto-sync from MSG91.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!manualMode && liveTemplates.length > 0 ? (
              <>
                <div className="space-y-2">
                  <Label htmlFor="s1-select">Select Approved MSG91 Template</Label>
                  <select
                    id="s1-select"
                    className="flex h-10 w-full rounded-md border border-[#D1D5DB] bg-white px-3 text-sm text-navy"
                    value={form.defaultConfirmTemplateName}
                    onChange={(e) => {
                      const picked = liveTemplates.find((t) => t.name === e.target.value);
                      setForm((p) => ({
                        ...p,
                        defaultConfirmTemplateName: e.target.value,
                        defaultConfirmNamespace:
                          picked?.namespace || p.defaultConfirmNamespace,
                      }));
                    }}
                  >
                    <option value="">— Select template —</option>
                    {liveTemplates.map((t) => (
                      <option key={t.name} value={t.name}>
                        {t.name} ({t.language} • {t.headerFormat}) [{t.status}]
                      </option>
                    ))}
                  </select>
                </div>
                {form.defaultConfirmNamespace && (
                  <div className="rounded-md bg-canvas border border-[#E5E7EB] px-3 py-2 text-[11px] text-slate-600">
                    Auto-filled namespace:{" "}
                    <code className="font-code text-navy">
                      {form.defaultConfirmNamespace}
                    </code>
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="space-y-2">
                  <Label htmlFor="s1-name">Template Name</Label>
                  <Input
                    id="s1-name"
                    className="font-code"
                    placeholder="exam_registration_confirm"
                    value={form.defaultConfirmTemplateName}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, defaultConfirmTemplateName: e.target.value }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="s1-ns">Template Namespace</Label>
                  <Input
                    id="s1-ns"
                    className="font-code"
                    placeholder="xxxxxxxx_xxxx_xxxx_xxxx_xxxxxxxxxxxx"
                    value={form.defaultConfirmNamespace}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, defaultConfirmNamespace: e.target.value }))
                    }
                  />
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <Badge variant="gold" className="w-fit mb-1">Stage 2 — Media Document / Image Utility</Badge>
            <CardTitle>Hall Ticket Template</CardTitle>
            <CardDescription>
              Sends verified Supabase Storage PDF or PNG attachment. Language &amp; variable counts auto-sync from MSG91.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!manualMode && liveTemplates.length > 0 ? (
              <>
                <div className="space-y-2">
                  <Label htmlFor="s2-select">Select Approved MSG91 Template</Label>
                  <select
                    id="s2-select"
                    className="flex h-10 w-full rounded-md border border-[#D1D5DB] bg-white px-3 text-sm text-navy"
                    value={form.defaultHallTicketTemplateName}
                    onChange={(e) => {
                      const picked = liveTemplates.find((t) => t.name === e.target.value);
                      setForm((p) => ({
                        ...p,
                        defaultHallTicketTemplateName: e.target.value,
                        defaultHallTicketNamespace:
                          picked?.namespace || p.defaultHallTicketNamespace,
                      }));
                    }}
                  >
                    <option value="">— Select template —</option>
                    {liveTemplates.map((t) => (
                      <option key={t.name} value={t.name}>
                        {t.name} ({t.language} • {t.headerFormat}) [{t.status}]
                      </option>
                    ))}
                  </select>
                </div>
                {form.defaultHallTicketNamespace && (
                  <div className="rounded-md bg-canvas border border-[#E5E7EB] px-3 py-2 text-[11px] text-slate-600">
                    Auto-filled namespace:{" "}
                    <code className="font-code text-navy">
                      {form.defaultHallTicketNamespace}
                    </code>
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="space-y-2">
                  <Label htmlFor="s2-name">Template Name</Label>
                  <Input
                    id="s2-name"
                    className="font-code"
                    placeholder="exam_hall_ticket_pdf"
                    value={form.defaultHallTicketTemplateName}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, defaultHallTicketTemplateName: e.target.value }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="s2-ns">Template Namespace</Label>
                  <Input
                    id="s2-ns"
                    className="font-code"
                    placeholder="xxxxxxxx_xxxx_xxxx_xxxx_xxxxxxxxxxxx"
                    value={form.defaultHallTicketNamespace}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, defaultHallTicketNamespace: e.target.value }))
                    }
                  />
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Android .bin Prevention Callout */}
      <div className="flex items-start gap-3 rounded-lg border border-gold-border bg-gold-soft px-4 py-3.5 text-sm text-navy">
        <ShieldCheck className="h-5 w-5 text-gold-dark shrink-0 mt-0.5" />
        <div className="space-y-1">
          <div className="font-semibold">Android WhatsApp <code>.bin</code> Protection Active</div>
          <p className="text-xs text-slate-700 leading-relaxed">
            Trisha ExamFlow strictly blocks Google Drive and raw GitHub URLs, uploads every Hall Ticket to Supabase Storage with explicit <code>Content-Type: application/pdf</code>, and verifies HTTP 200 before every MSG91 API call.
          </p>
        </div>
      </div>

      <div className="flex justify-end">
        <Button type="submit" variant="gold" size="lg" disabled={saving}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {saving ? "Saving..." : "Save MSG91 Configuration"}
        </Button>
      </div>
    </form>

    <Msg91TemplateManager onSelectDefault={applyTemplateAsDefault} />
    </div>
  );
}
