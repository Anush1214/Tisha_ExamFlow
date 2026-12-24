"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Palette,
  MessageSquareText,
  Send,
  X,
  Award,
} from "lucide-react";
import { Button } from "@/components/ui/button";

type SyncMsg = { type: "ok" | "err"; text: string };

export function SyncSheetButton({ examId, disabled }: { examId: string; disabled?: boolean }) {
  const router = useRouter();
  const [syncing, setSyncing] = React.useState(false);
  const [msg, setMsg] = React.useState<SyncMsg | null>(null);

  const handleSync = async () => {
    setSyncing(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/exams/${examId}/sync`, { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        result?: {
          newValidCount: number;
          duplicateCount: number;
          confirmationsSent: number;
        };
      };
      if (!res.ok) {
        setMsg({ type: "err", text: data.error || "Sync failed." });
        return;
      }
      const r = data.result;
      setMsg({
        type: "ok",
        text: `Synced: ${r?.newValidCount ?? 0} new, ${r?.duplicateCount ?? 0} duplicates, ${r?.confirmationsSent ?? 0} confirmations sent.`,
      });
      router.refresh();
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="flex flex-col items-start gap-1.5">
      <Button variant="default" onClick={handleSync} disabled={syncing || disabled}>
        <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
        {syncing ? "Syncing Sheet..." : "Sync Sheet Now"}
      </Button>
      {msg && (
        <span
          className={`inline-flex items-center gap-1 text-xs ${
            msg.type === "ok" ? "text-status-success" : "text-status-danger"
          }`}
        >
          {msg.type === "ok" ? (
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          ) : (
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          )}
          {msg.text}
        </span>
      )}
    </div>
  );
}

export function ExamWorkspaceToolbar({
  examId,
  syncDisabled,
}: {
  examId: string;
  syncDisabled?: boolean;
}) {
  const router = useRouter();
  const [syncing, setSyncing] = React.useState(false);
  const [msg, setMsg] = React.useState<SyncMsg | null>(null);

  const handleSync = async () => {
    setSyncing(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/exams/${examId}/sync`, { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        result?: {
          newValidCount: number;
          duplicateCount: number;
          confirmationsSent: number;
        };
      };
      if (!res.ok) {
        setMsg({ type: "err", text: data.error || "Sync failed." });
        return;
      }
      const r = data.result;
      setMsg({
        type: "ok",
        text: `Synced: ${r?.newValidCount ?? 0} new, ${r?.duplicateCount ?? 0} duplicates, ${r?.confirmationsSent ?? 0} confirmations sent.`,
      });
      router.refresh();
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="pt-4 border-t border-[#E5E7EB] space-y-3">
      <div className="flex flex-wrap items-center gap-2.5">
        <Button
          variant="default"
          onClick={handleSync}
          disabled={syncing || syncDisabled}
        >
          <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
          {syncing ? "Syncing Sheet..." : "Sync Sheet Now"}
        </Button>
        <Button asChild variant="outline">
          <Link href={`/exams/${examId}/template`}>
            <Palette className="h-4 w-4 text-gold-dark" />
            Template Studio
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link href={`/exams/${examId}/messages`}>
            <MessageSquareText className="h-4 w-4 text-gold-dark" />
            Messages &amp; Previews
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link href={`/exams/${examId}/reports`}>
            <Award className="h-4 w-4 text-gold-dark" />
            Marks &amp; Reports
          </Link>
        </Button>
        <Button asChild variant="gold" className="sm:ml-auto">
          <Link href={`/exams/${examId}/dispatch`}>
            <Send className="h-4 w-4" />
            Send Hall Tickets
          </Link>
        </Button>
      </div>

      {msg && (
        <div
          className={`flex items-center justify-between gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium ${
            msg.type === "ok"
              ? "border-green-200 bg-green-50 text-status-success"
              : "border-red-200 bg-red-50 text-status-danger"
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            {msg.type === "ok" ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            )}
            {msg.text}
          </span>
          <button
            type="button"
            onClick={() => setMsg(null)}
            aria-label="Dismiss sync status"
            className="opacity-70 hover:opacity-100 transition-opacity"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
