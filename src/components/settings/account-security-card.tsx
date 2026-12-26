"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  KeyRound,
  MailCheck,
  Loader2,
  CheckCircle2,
  AlertCircle,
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

export function AccountSecurityCard({
  currentName,
  currentEmail,
}: {
  currentName: string;
  currentEmail: string;
}) {
  const router = useRouter();
  const [verifyMethod, setVerifyMethod] = React.useState<"OTP" | "PASSWORD">("OTP");
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [otp, setOtp] = React.useState("");
  const [otpToken, setOtpToken] = React.useState("");
  const [sendingOtp, setSendingOtp] = React.useState(false);
  const [otpSentTo, setOtpSentTo] = React.useState<string | null>(null);

  const [newName, setNewName] = React.useState(currentName);
  const [newEmail, setNewEmail] = React.useState(currentEmail);
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");

  const [saving, setSaving] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const handleSendOtp = async () => {
    setSendingOtp(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/auth/account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "SEND_OTP" }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        otpToken?: string;
        sentTo?: string;
      };
      if (!res.ok || !data.otpToken) {
        setFeedback({ type: "err", text: data.error || "Could not send OTP." });
        return;
      }
      setOtpToken(data.otpToken);
      setOtpSentTo(data.sentTo || currentEmail);
      setFeedback({
        type: "ok",
        text: `6-digit OTP sent to ${data.sentTo || currentEmail}. Valid for 10 minutes.`,
      });
    } finally {
      setSendingOtp(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (newPassword && newPassword !== confirmPassword) {
      setFeedback({ type: "err", text: "New password and confirmation do not match." });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/auth/account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "UPDATE",
          verifyMethod,
          currentPassword: verifyMethod === "PASSWORD" ? currentPassword : undefined,
          otp: verifyMethod === "OTP" ? otp : undefined,
          otpToken: verifyMethod === "OTP" ? otpToken : undefined,
          newName: newName.trim() || undefined,
          newEmail: newEmail.trim() || undefined,
          newPassword: newPassword || undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
      };
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Update failed." });
        return;
      }
      setCurrentPassword("");
      setOtp("");
      setOtpToken("");
      setOtpSentTo(null);
      setNewPassword("");
      setConfirmPassword("");
      setFeedback({
        type: "ok",
        text: data.message || "Sign-in email and/or password updated successfully!",
      });
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-gold-dark" />
          Account Security — Sign-In Email &amp; Password
        </CardTitle>
        <CardDescription>
          Change your portal login email (username) or password easily using either a{" "}
          <strong>6-digit Email OTP</strong> or your <strong>current password</strong>.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSave} className="space-y-5 max-w-2xl">
          {/* Verification Method Toggle */}
          <div className="space-y-2">
            <Label>Step 1 — Verify Your Identity</Label>
            <div className="inline-flex rounded-lg border border-[#D1D5DB] bg-canvas p-1 gap-1">
              <button
                type="button"
                onClick={() => {
                  setVerifyMethod("OTP");
                  setFeedback(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  verifyMethod === "OTP"
                    ? "bg-navy text-white shadow-sm"
                    : "text-slate-600 hover:text-navy"
                }`}
              >
                <MailCheck className="h-3.5 w-3.5" /> Email OTP (6-Digit)
              </button>
              <button
                type="button"
                onClick={() => {
                  setVerifyMethod("PASSWORD");
                  setFeedback(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  verifyMethod === "PASSWORD"
                    ? "bg-navy text-white shadow-sm"
                    : "text-slate-600 hover:text-navy"
                }`}
              >
                <KeyRound className="h-3.5 w-3.5" /> Current Password
              </button>
            </div>
          </div>

          {verifyMethod === "OTP" ? (
            <div className="flex flex-col sm:flex-row sm:items-end gap-3 rounded-lg border border-gold-border bg-gold-soft/50 p-4">
              <div className="flex-1 space-y-1.5">
                <Label htmlFor="acct-otp">6-Digit OTP sent to {currentEmail}</Label>
                <Input
                  id="acct-otp"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="Enter 6-digit code"
                  className="font-code tracking-widest"
                  autoComplete="one-time-code"
                />
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => void handleSendOtp()}
                disabled={sendingOtp}
                className="shrink-0"
              >
                {sendingOtp ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <MailCheck className="h-4 w-4 text-gold-dark" />
                )}
                {otpSentTo ? "Resend OTP" : "Send 6-Digit OTP"}
              </Button>
            </div>
          ) : (
            <div className="space-y-1.5">
              <Label htmlFor="acct-cur-pw">Current Password</Label>
              <Input
                id="acct-cur-pw"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter your current sign-in password"
                autoComplete="current-password"
              />
            </div>
          )}

          {/* New Details */}
          <div className="grid gap-4 sm:grid-cols-2 pt-2 border-t border-[#E5E7EB]">
            <div className="space-y-1.5">
              <Label htmlFor="acct-new-name">Display Name</Label>
              <Input
                id="acct-new-name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Trisha Exam Controller"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="acct-new-email">Sign-In Email (Username)</Label>
              <Input
                id="acct-new-email"
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="admin@trishaedu.com"
                autoComplete="off"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="acct-new-pw">New Password (leave blank to keep current)</Label>
              <Input
                id="acct-new-pw"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                autoComplete="new-password"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="acct-confirm-pw">Confirm New Password</Label>
              <Input
                id="acct-confirm-pw"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-type new password"
                autoComplete="new-password"
              />
            </div>
          </div>

          {feedback && (
            <div
              className={`flex items-center gap-2 rounded-lg border px-4 py-2.5 text-xs font-medium ${
                feedback.type === "ok"
                  ? "border-emerald-200 bg-status-success-bg text-status-success"
                  : "border-red-200 bg-status-danger-bg text-status-danger"
              }`}
            >
              {feedback.type === "ok" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              {feedback.text}
            </div>
          )}

          <Button type="submit" variant="gold" disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
            {saving ? "Updating Credentials..." : "Update Sign-In Details"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
