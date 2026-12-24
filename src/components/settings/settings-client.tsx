"use client";

import * as React from "react";
import {
  Building2,
  CheckCircle2,
  AlertCircle,
  Upload,
  Plus,
  Trash2,
  Save,
  Loader2,
  Copy,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { TrishaLogo } from "@/components/brand/trisha-logo";
import type { CampusPreset } from "@/lib/constants";

interface SettingsData {
  name: string;
  tagline: string;
  logoUrl: string | null;
  address: string;
  helplinePhones: string;
  defaultSupportEmail: string;
  campusPresets: CampusPreset[];
}

export function SettingsClient({
  initialSettings,
  serviceAccountEmail,
}: {
  initialSettings: SettingsData;
  serviceAccountEmail: string;
}) {
  const [form, setForm] = React.useState<SettingsData>(initialSettings);
  const [saving, setSaving] = React.useState(false);
  const [uploadingLogo, setUploadingLogo] = React.useState(false);
  const [copiedBot, setCopiedBot] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Failed to save settings." });
        return;
      }
      setFeedback({ type: "success", text: "Institution settings saved successfully." });
    } catch {
      setFeedback({ type: "error", text: "Network error while saving settings." });
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/settings/upload-logo", { method: "POST", body: fd });
      const data = (await res.json().catch(() => ({}))) as {
        logoUrl?: string;
        error?: string;
      };
      if (!res.ok || !data.logoUrl) {
        setFeedback({ type: "error", text: data.error || "Logo upload failed." });
        return;
      }
      setForm((prev) => ({ ...prev, logoUrl: data.logoUrl ?? null }));
      setFeedback({
        type: "success",
        text: "Official Trisha logo updated. Refresh to see it across the sidebar.",
      });
    } catch {
      setFeedback({ type: "error", text: "Network error while uploading logo." });
    } finally {
      setUploadingLogo(false);
      e.target.value = "";
    }
  };

  const updateCampus = (idx: number, patch: Partial<CampusPreset>) => {
    setForm((prev) => ({
      ...prev,
      campusPresets: prev.campusPresets.map((c, i) => (i === idx ? { ...c, ...patch } : c)),
    }));
  };

  const addCampus = () => {
    setForm((prev) => ({
      ...prev,
      campusPresets: [
        ...prev.campusPresets,
        {
          id: `campus-${Date.now()}`,
          name: "New Trisha Campus / Centre",
          shortName: "New Campus",
          code: "NEW",
          city: "Udupi",
          defaultVenue: "Trisha Campus Examination Centre",
        },
      ],
    }));
  };

  const removeCampus = (idx: number) => {
    setForm((prev) => ({
      ...prev,
      campusPresets: prev.campusPresets.filter((_, i) => i !== idx),
    }));
  };

  const copyBotEmail = async () => {
    if (!serviceAccountEmail) return;
    await navigator.clipboard.writeText(serviceAccountEmail);
    setCopiedBot(true);
    setTimeout(() => setCopiedBot(false), 2000);
  };

  return (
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

      {/* Brand Identity & Logo */}
      <Card>
        <CardHeader>
          <CardTitle>Brand Identity &amp; Official Logo</CardTitle>
          <CardDescription>
            Displayed in the sidebar, login page, emails, and verification cards. Until uploaded, the academic crest SVG fallback is shown.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <div className="flex items-center gap-4">
              <TrishaLogo logoUrl={form.logoUrl} size="lg" variant="light" />
              <div className="space-y-1">
                <div className="text-sm font-semibold text-navy">
                  {form.logoUrl ? "Custom Uploaded Logo Active" : "Default Trisha Logo Active"}
                </div>
                <p className="text-xs text-slate-500">
                  PNG, JPEG, WEBP, or SVG up to 2 MB. Replace anytime.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
              <label className="inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-md border border-[#E5E7EB] bg-white px-3 text-xs font-semibold text-navy hover:bg-gold-soft hover:border-gold-border">
                {uploadingLogo ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Upload className="h-3.5 w-3.5 text-gold-dark" />
                )}
                {uploadingLogo ? "Uploading..." : "Upload Logo"}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={handleLogoUpload}
                  className="hidden"
                  disabled={uploadingLogo}
                />
              </label>
              {form.logoUrl && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setForm((p) => ({ ...p, logoUrl: null }))}
                >
                  Reset to Default Logo
                </Button>
              )}
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="inst-name">Institution Name</Label>
              <Input
                id="inst-name"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="inst-tagline">Tagline / Watermark</Label>
              <Input
                id="inst-tagline"
                value={form.tagline}
                onChange={(e) => setForm((p) => ({ ...p, tagline: e.target.value }))}
              />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="inst-address">Default Address (Footer &amp; Hall Tickets)</Label>
              <Input
                id="inst-address"
                value={form.address}
                onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="inst-phones">Helpline Phones</Label>
              <Input
                id="inst-phones"
                value={form.helplinePhones}
                onChange={(e) => setForm((p) => ({ ...p, helplinePhones: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="inst-email">Default Support Email</Label>
              <Input
                id="inst-email"
                type="email"
                value={form.defaultSupportEmail}
                onChange={(e) =>
                  setForm((p) => ({ ...p, defaultSupportEmail: e.target.value }))
                }
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Google Service Account Read-Only Box */}
      <Card>
        <CardHeader>
          <CardTitle>Google Cloud Service Account Bot</CardTitle>
          <CardDescription>
            Zero per-exam Apps Script: share every exam&apos;s Google Sheet with this email address (Editor role).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-lg border border-gold-border bg-gold-soft px-4 py-3">
            <code className="font-code text-xs text-navy flex-1 break-all">
              {serviceAccountEmail || "Not set — configure GOOGLE_SERVICE_ACCOUNT_EMAIL in .env"}
            </code>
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
        </CardContent>
      </Card>

      {/* Editable Campus Presets */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5 text-gold-dark" />
              Campus Presets
            </CardTitle>
            <CardDescription>
              Used as quick presets when creating exams and configuring Hall Ticket centre codes.
            </CardDescription>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={addCampus}>
            <Plus className="h-3.5 w-3.5" />
            Add Campus
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {form.campusPresets.map((campus, idx) => (
            <div
              key={campus.id}
              className="grid gap-3 rounded-lg border border-[#E5E7EB] bg-canvas/60 p-4 md:grid-cols-12 items-end"
            >
              <div className="md:col-span-4 space-y-1">
                <Label className="text-xs">Campus Full Name</Label>
                <Input
                  value={campus.name}
                  onChange={(e) => updateCampus(idx, { name: e.target.value })}
                />
              </div>
              <div className="md:col-span-2 space-y-1">
                <Label className="text-xs">Code</Label>
                <Input
                  className="font-code uppercase"
                  value={campus.code}
                  onChange={(e) =>
                    updateCampus(idx, { code: e.target.value.toUpperCase() })
                  }
                />
              </div>
              <div className="md:col-span-2 space-y-1">
                <Label className="text-xs">Short Name</Label>
                <Input
                  value={campus.shortName}
                  onChange={(e) => updateCampus(idx, { shortName: e.target.value })}
                />
              </div>
              <div className="md:col-span-3 space-y-1">
                <Label className="text-xs">Default Venue</Label>
                <Input
                  value={campus.defaultVenue}
                  onChange={(e) => updateCampus(idx, { defaultVenue: e.target.value })}
                />
              </div>
              <div className="md:col-span-1 flex justify-end">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => removeCampus(idx)}
                  aria-label="Remove campus"
                  className="text-status-danger hover:bg-status-danger-bg"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" variant="gold" size="lg" disabled={saving}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {saving ? "Saving Settings..." : "Save Institution Settings"}
        </Button>
      </div>
    </form>
  );
}
