"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { RefreshCw, CheckCircle2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

export function SyncSheetButton({ examId, disabled }: { examId: string; disabled?: boolean }) {
  const router = useRouter();
  const [syncing, setSyncing] = React.useState(false);
  const [msg, setMsg] = React.useState<{ type: "ok" | "err"; text: string } | null>(null);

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
    <div className="flex flex-col items-end gap-1.5">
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
            <CheckCircle2 className="h-3.5 w-3.5" />
          ) : (
            <AlertCircle className="h-3.5 w-3.5" />
          )}
          {msg.text}
        </span>
      )}
    </div>
  );
}
