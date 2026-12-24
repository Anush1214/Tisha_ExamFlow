"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import {
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  Clock,
  Lock,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { TrishaLogo } from "@/components/brand/trisha-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { DEFAULT_INSTITUTION } from "@/lib/constants";
import { formatIST } from "@/lib/utils";

interface VerifyResponse {
  valid: boolean;
  reason?: string;
  message?: string;
  candidate?: {
    hallTicketNo: string;
    fullName: string;
    centre: string;
    venue: string;
    classOrCategory: string;
    schoolOrCollege: string;
    gateAttendance: "PENDING" | "PRESENT";
    checkedInAt: string | null;
  };
  exam?: {
    id: string;
    title: string;
    campus: string;
    examDate: string | null;
    reportingTime: string | null;
    enforceExamDayOnly: boolean;
  };
}

export function VerifyCardClient() {
  const searchParams = useSearchParams();
  const exam = searchParams.get("exam") ?? "";
  const reg = searchParams.get("reg") ?? "";
  const sig = searchParams.get("sig") ?? "";

  const [loading, setLoading] = React.useState(true);
  const [data, setData] = React.useState<VerifyResponse | null>(null);
  const [pin, setPin] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [pinError, setPinError] = React.useState<string | null>(null);
  const [justCheckedIn, setJustCheckedIn] = React.useState(false);

  React.useEffect(() => {
    try {
      const savedPin = window.localStorage.getItem(`trisha_gate_pin_${exam}`);
      if (savedPin && /^\d{4}$/.test(savedPin)) setPin(savedPin);
    } catch {
      // Ignore storage errors
    }
  }, [exam]);

  React.useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const qs = new URLSearchParams({ exam, reg, sig }).toString();
        const res = await fetch(`/api/verify?${qs}`, { cache: "no-store" });
        const json = (await res.json()) as VerifyResponse;
        if (active) setData(json);
      } catch {
        if (active) {
          setData({
            valid: false,
            message: "Network error while verifying this Hall Ticket.",
          });
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [exam, reg, sig]);

  const handleCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ exam, reg, sig, pin }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        ok?: boolean;
        checkedInAt?: string;
      };
      if (!res.ok) {
        setPinError(json.error || "Check-in failed.");
        return;
      }
      try {
        window.localStorage.setItem(`trisha_gate_pin_${exam}`, pin);
      } catch {
        // Ignore storage errors
      }
      setJustCheckedIn(true);
      setData((prev) =>
        prev && prev.candidate
          ? {
              ...prev,
              candidate: {
                ...prev.candidate,
                gateAttendance: "PRESENT",
                checkedInAt: json.checkedInAt || new Date().toISOString(),
              },
            }
          : prev
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-md space-y-5">
        {/* Header */}
        <div className="flex flex-col items-center text-center gap-2">
          <TrishaLogo size="lg" variant="light" />
          <div className="font-serif text-xl font-bold text-navy">
            {DEFAULT_INSTITUTION.name}
          </div>
          <p className="text-xs text-slate-500">
            Official Hall Ticket Gate Verification
          </p>
        </div>

        {loading ? (
          <div className="trisha-surface p-10 flex flex-col items-center gap-3 text-sm text-slate-600">
            <Loader2 className="h-6 w-6 animate-spin text-gold-dark" />
            Verifying cryptographic HMAC signature...
          </div>
        ) : !data?.valid || !data.candidate || !data.exam ? (
          <div className="rounded-xl border-2 border-red-300 bg-status-danger-bg p-6 text-center space-y-3 shadow-card">
            <ShieldAlert className="h-12 w-12 text-status-danger mx-auto" />
            <h2 className="font-serif text-xl font-bold text-status-danger">
              Invalid or Tampered Ticket
            </h2>
            <p className="text-sm text-red-900">
              {data?.message ||
                data?.reason ||
                "This QR code signature could not be verified."}
            </p>
          </div>
        ) : (
          <>
            {/* Status Card */}
            <div
              className={`rounded-xl border-2 bg-white shadow-card overflow-hidden ${
                justCheckedIn
                  ? "border-emerald-500"
                  : data.candidate.gateAttendance === "PRESENT"
                  ? "border-amber-400"
                  : "border-blue-500"
              }`}
            >
              <div
                className={`px-5 py-4 text-white flex items-center justify-between ${
                  justCheckedIn
                    ? "bg-status-success"
                    : data.candidate.gateAttendance === "PRESENT"
                    ? "bg-status-warning"
                    : "bg-status-info"
                }`}
              >
                <div className="flex items-center gap-2 font-semibold text-sm">
                  {justCheckedIn ? (
                    <CheckCircle2 className="h-5 w-5" />
                  ) : data.candidate.gateAttendance === "PRESENT" ? (
                    <Clock className="h-5 w-5" />
                  ) : (
                    <ShieldCheck className="h-5 w-5" />
                  )}
                  {justCheckedIn
                    ? "CHECKED IN SUCCESSFULLY"
                    : data.candidate.gateAttendance === "PRESENT"
                    ? "ALREADY CHECKED IN"
                    : "VALID HALL TICKET"}
                </div>
                <Badge className="bg-white/20 text-white border-white/30">
                  HMAC OK
                </Badge>
              </div>

              <div className="p-5 space-y-4">
                <div className="rounded-lg bg-gold-soft border border-gold-border px-4 py-3 text-center">
                  <div className="text-[10px] font-semibold uppercase tracking-widest text-gold-dark">
                    Hall Ticket Number
                  </div>
                  <div className="font-code text-2xl font-bold text-navy mt-0.5">
                    {data.candidate.hallTicketNo}
                  </div>
                </div>

                <div className="space-y-2 text-sm">
                  <div className="flex justify-between border-b border-[#E5E7EB] pb-2">
                    <span className="text-slate-500">Candidate</span>
                    <span className="font-bold text-navy text-right">
                      {data.candidate.fullName}
                    </span>
                  </div>
                  <div className="flex justify-between border-b border-[#E5E7EB] pb-2">
                    <span className="text-slate-500">Exam</span>
                    <span className="font-medium text-navy text-right">
                      {data.exam.title}
                    </span>
                  </div>
                  <div className="flex justify-between border-b border-[#E5E7EB] pb-2">
                    <span className="text-slate-500">Class / Category</span>
                    <span className="font-medium text-navy text-right">
                      {data.candidate.classOrCategory}
                    </span>
                  </div>
                  <div className="flex justify-between border-b border-[#E5E7EB] pb-2">
                    <span className="text-slate-500">Centre</span>
                    <span className="font-medium text-navy text-right">
                      {data.candidate.centre}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Exam Date</span>
                    <span className="font-medium text-navy text-right">
                      {formatIST(data.exam.examDate)}
                    </span>
                  </div>
                </div>

                {data.candidate.gateAttendance === "PRESENT" &&
                  data.candidate.checkedInAt && (
                    <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-status-warning text-center">
                      Checked in at{" "}
                      <strong>
                        {formatIST(data.candidate.checkedInAt, {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}{" "}
                        IST
                      </strong>
                    </div>
                  )}
              </div>
            </div>

            {/* Gate Volunteer Check-In Form (NEVER auto-fires on GET) */}
            {data.candidate.gateAttendance !== "PRESENT" && (
              <form
                onSubmit={handleCheckIn}
                className="trisha-surface p-5 space-y-4"
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-navy">
                  <Lock className="h-4 w-4 text-gold-dark" />
                  Gate Volunteer Check-In
                </div>
                <p className="text-xs text-slate-500">
                  Students cannot self-check-in by scanning their PDF. Enter the
                  4-digit exam Gate PIN to mark attendance as PRESENT.
                </p>

                {pinError && (
                  <div className="flex items-center gap-2 rounded-md border border-red-200 bg-status-danger-bg px-3 py-2 text-xs text-status-danger">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{pinError}</span>
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="gate-pin">4-Digit Gate PIN</Label>
                  <Input
                    id="gate-pin"
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    required
                    placeholder="••••"
                    className="font-code text-center text-xl tracking-[0.5em]"
                    value={pin}
                    onChange={(e) =>
                      setPin(e.target.value.replace(/\D/g, "").slice(0, 4))
                    }
                  />
                </div>

                <Button
                  type="submit"
                  variant="gold"
                  size="lg"
                  className="w-full"
                  disabled={submitting || pin.length !== 4}
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                  Mark Candidate PRESENT
                </Button>
              </form>
            )}
          </>
        )}

        <p className="text-center text-[11px] text-slate-500">
          {DEFAULT_INSTITUTION.tagline}
        </p>
      </div>
    </div>
  );
}
