"use client";

import * as React from "react";
import {
  Mail,
  Plus,
  Send,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldCheck,
  Pencil,
  X,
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
import { formatIST } from "@/lib/utils";

export interface EmailAccountDTO {
  id: string;
  label: string;
  fromName: string;
  fromEmail: string;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  replyTo: string | null;
  dailyLimit: number;
  isActive: boolean;
  lastVerifiedAt: string | null;
  _count?: { exams: number };
}

const EMPTY_FORM = {
  label: "",
  fromName: "Trisha Examinations",
  fromEmail: "",
  smtpHost: "smtp.gmail.com",
  smtpPort: 465,
  smtpSecure: true,
  smtpUser: "",
  smtpPassword: "",
  replyTo: "",
  dailyLimit: 500,
};

export function EmailAccountsClient({
  initialAccounts,
}: {
  initialAccounts: EmailAccountDTO[];
}) {
  const [accounts, setAccounts] = React.useState<EmailAccountDTO[]>(initialAccounts);
  const [showForm, setShowForm] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [form, setForm] = React.useState(EMPTY_FORM);
  const [submitting, setSubmitting] = React.useState(false);
  const [testTarget, setTestTarget] = React.useState<Record<string, string>>({});
  const [testingId, setTestingId] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const reload = async () => {
    const res = await fetch("/api/email-accounts");
    if (res.ok) {
      const data = (await res.json()) as { accounts: EmailAccountDTO[] };
      setAccounts(data.accounts);
    }
  };

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setShowForm(true);
    setFeedback(null);
  };

  const openEdit = (acc: EmailAccountDTO) => {
    setEditingId(acc.id);
    setForm({
      label: acc.label,
      fromName: acc.fromName,
      fromEmail: acc.fromEmail,
      smtpHost: acc.smtpHost,
      smtpPort: acc.smtpPort,
      smtpSecure: acc.smtpSecure,
      smtpUser: acc.smtpUser,
      smtpPassword: "",
      replyTo: acc.replyTo || "",
      dailyLimit: acc.dailyLimit,
    });
    setShowForm(true);
    setFeedback(null);
  };

  const applyPreset = (preset: "gmail" | "workspace" | "brevo") => {
    if (preset === "gmail") {
      setForm((p) => ({ ...p, smtpHost: "smtp.gmail.com", smtpPort: 465, smtpSecure: true }));
    } else if (preset === "workspace") {
      setForm((p) => ({ ...p, smtpHost: "smtp.gmail.com", smtpPort: 587, smtpSecure: false }));
    } else {
      setForm((p) => ({ ...p, smtpHost: "smtp-relay.brevo.com", smtpPort: 587, smtpSecure: false }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const url = editingId ? `/api/email-accounts/${editingId}` : "/api/email-accounts";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Could not save SMTP account." });
        return;
      }
      await reload();
      setShowForm(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
      setFeedback({
        type: "success",
        text: editingId
          ? "SMTP account updated securely."
          : "New sender email account encrypted and added.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string, label: string) => {
    if (!confirm(`Delete sender profile "${label}"? Linked exams will keep working once reassigned.`)) return;
    const res = await fetch(`/api/email-accounts/${id}`, { method: "DELETE" });
    if (res.ok) {
      await reload();
      setFeedback({ type: "success", text: `Deleted "${label}".` });
    } else {
      setFeedback({ type: "error", text: "Failed to delete email account." });
    }
  };

  const handleSendTest = async (acc: EmailAccountDTO) => {
    const to = (testTarget[acc.id] || acc.fromEmail).trim();
    if (!to) return;
    setTestingId(acc.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/email-accounts/${acc.id}/test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Test email failed." });
        return;
      }
      await reload();
      setFeedback({
        type: "success",
        text: `SMTP verified! Trisha test email sent to ${to}.`,
      });
    } finally {
      setTestingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-2 text-sm text-slate-600">
          <ShieldCheck className="h-4 w-4 text-status-success" />
          <span>
            SMTP passwords are encrypted with <strong>AES-256-GCM</strong> and never exposed to the browser.
          </span>
        </div>
        <Button variant="gold" onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Add Email Account
        </Button>
      </div>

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

      {showForm && (
        <Card className="border-gold-border">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle>
                {editingId ? "Edit Sender Email Account" : "Add Sender Email Account"}
              </CardTitle>
              <CardDescription>
                Choose a quick preset or enter custom SMTP credentials (use a 16-character Gmail App Password for Google accounts).
              </CardDescription>
            </div>
            <Button variant="ghost" size="icon" onClick={() => setShowForm(false)}>
              <X className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2 mb-5">
              <Button type="button" variant="outline" size="sm" onClick={() => applyPreset("gmail")}>
                Gmail (SSL 465)
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => applyPreset("workspace")}>
                Workspace (TLS 587)
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => applyPreset("brevo")}>
                Brevo Relay (587)
              </Button>
            </div>

            <form onSubmit={handleSubmit} className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Profile Label</Label>
                <Input
                  required
                  placeholder="e.g., DISHA / Udupi Admissions"
                  value={form.label}
                  onChange={(e) => setForm((p) => ({ ...p, label: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>From Name</Label>
                <Input
                  required
                  placeholder="Trisha Group Examinations"
                  value={form.fromName}
                  onChange={(e) => setForm((p) => ({ ...p, fromName: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>From Email</Label>
                <Input
                  required
                  type="email"
                  placeholder="udupi98@siddhanthfoundation.com"
                  value={form.fromEmail}
                  onChange={(e) => {
                    const nextEmail = e.target.value;
                    setForm((p) => ({
                      ...p,
                      fromEmail: nextEmail,
                      // Keep SMTP Username synced while the user is still typing the initial From Email
                      smtpUser:
                        !p.smtpUser || p.smtpUser === p.fromEmail ? nextEmail : p.smtpUser,
                    }));
                  }}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Reply-To (Optional)</Label>
                <Input
                  type="email"
                  placeholder="admissions@trishaedu.com"
                  value={form.replyTo}
                  onChange={(e) => setForm((p) => ({ ...p, replyTo: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>SMTP Host</Label>
                <Input
                  required
                  className="font-code"
                  value={form.smtpHost}
                  onChange={(e) => setForm((p) => ({ ...p, smtpHost: e.target.value }))}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Port</Label>
                  <Input
                    required
                    type="number"
                    className="font-code"
                    value={form.smtpPort}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        smtpPort: Number(e.target.value) || 465,
                        smtpSecure: Number(e.target.value) === 465,
                      }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Daily Limit</Label>
                  <Input
                    type="number"
                    value={form.dailyLimit}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, dailyLimit: Number(e.target.value) || 500 }))
                    }
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>SMTP Username</Label>
                <Input
                  required
                  autoComplete="off"
                  value={form.smtpUser}
                  onChange={(e) => setForm((p) => ({ ...p, smtpUser: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>
                  SMTP Password / App Password{" "}
                  {editingId && <span className="text-slate-400">(blank = keep)</span>}
                </Label>
                <Input
                  required={!editingId}
                  type="password"
                  autoComplete="new-password"
                  placeholder="16-char Gmail App Password"
                  value={form.smtpPassword}
                  onChange={(e) => setForm((p) => ({ ...p, smtpPassword: e.target.value }))}
                />
              </div>
              <div className="md:col-span-2 flex items-center justify-between pt-2">
                <label className="flex items-center gap-2 text-sm text-navy">
                  <input
                    type="checkbox"
                    checked={form.smtpSecure}
                    onChange={(e) => setForm((p) => ({ ...p, smtpSecure: e.target.checked }))}
                    className="rounded border-slate-300"
                  />
                  Use implicit SSL/TLS (typically port 465)
                </label>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" variant="gold" disabled={submitting}>
                    {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                    {editingId ? "Update Account" : "Save Account"}
                  </Button>
                </div>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {accounts.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gold-tint text-gold-dark mb-3">
              <Mail className="h-6 w-6" />
            </div>
            <h3 className="font-serif text-lg font-semibold text-navy">
              No sender email accounts yet
            </h3>
            <p className="mt-1 max-w-md text-sm text-slate-500">
              Add accounts like <code>udupi98@siddhanthfoundation.com</code> or{" "}
              <code>admissions@trishaedu.com</code> and verify them before linking to exams.
            </p>
            <Button variant="gold" size="sm" className="mt-4" onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Add First Email Account
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {accounts.map((acc) => (
            <Card key={acc.id}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <CardTitle className="truncate">{acc.label}</CardTitle>
                    <CardDescription className="font-code text-xs mt-0.5 truncate">
                      {acc.fromName} &lt;{acc.fromEmail}&gt;
                    </CardDescription>
                  </div>
                  <Badge variant={acc.lastVerifiedAt ? "success" : "warning"}>
                    {acc.lastVerifiedAt ? "Verified" : "Unverified"}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 rounded-md bg-canvas/80 p-3 border border-[#E5E7EB]">
                  <div>
                    <span className="text-slate-400">SMTP:</span>{" "}
                    <span className="font-code text-navy">
                      {acc.smtpHost}:{acc.smtpPort}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400">Daily Limit:</span>{" "}
                    <span className="font-semibold text-navy">{acc.dailyLimit}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">Linked Exams:</span>{" "}
                    <span className="font-semibold text-navy">{acc._count?.exams ?? 0}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">Last Verified:</span>{" "}
                    <span className="text-navy">{formatIST(acc.lastVerifiedAt)}</span>
                  </div>
                </div>

                {/* Live Send Test Email */}
                <div className="flex gap-2">
                  <Input
                    type="email"
                    placeholder={`Test recipient (default: ${acc.fromEmail})`}
                    value={testTarget[acc.id] ?? ""}
                    onChange={(e) =>
                      setTestTarget((p) => ({ ...p, [acc.id]: e.target.value }))
                    }
                    className="h-9 text-xs"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => handleSendTest(acc)}
                    disabled={testingId === acc.id}
                    className="shrink-0"
                  >
                    {testingId === acc.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    Send Test
                  </Button>
                </div>

                <div className="flex justify-end gap-2 pt-1 border-t border-[#E5E7EB]">
                  <Button variant="ghost" size="sm" onClick={() => openEdit(acc)}>
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDelete(acc.id, acc.label)}
                    className="text-status-danger hover:bg-status-danger-bg"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
