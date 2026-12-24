"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Power,
  PowerOff,
  Trash2,
  Loader2,
  AlertTriangle,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";

interface ExamActionsProps {
  examId: string;
  examTitle: string;
  status: string;
  registrationCount?: number;
  variant?: "compact" | "workspace";
}

export function ExamActions({
  examId,
  examTitle,
  status,
  registrationCount = 0,
  variant = "compact",
}: ExamActionsProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [toggling, setToggling] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const isActive = status === "ACTIVE";

  const handleToggleStatus = async () => {
    setToggling(true);
    setError(null);
    const nextStatus = isActive ? "ARCHIVED" : "ACTIVE";
    try {
      const res = await fetch(`/api/exams/${examId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) {
        const d = (await res.json().catch(() => ({}))) as { error?: string };
        setError(d.error || "Could not update exam status.");
        return;
      }
      router.refresh();
    } finally {
      setToggling(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    setError(null);
    try {
      const res = await fetch(`/api/exams/${examId}`, { method: "DELETE" });
      if (!res.ok) {
        const d = (await res.json().catch(() => ({}))) as { error?: string };
        setError(d.error || "Could not delete exam.");
        return;
      }
      setConfirmOpen(false);
      // Always redirect away if the user deleted the exam they are currently viewing
      if (pathname === `/exams/${examId}` || pathname.startsWith(`/exams/${examId}/`)) {
        router.replace("/exams");
      } else {
        router.refresh();
      }
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <div className="inline-flex items-center gap-1.5">
        <Button
          type="button"
          variant="outline"
          size={variant === "compact" ? "sm" : "default"}
          onClick={() => void handleToggleStatus()}
          disabled={toggling || deleting}
          title={
            isActive
              ? "Deactivate exam (pauses auto Sheet sync without deleting data)"
              : "Activate exam (resumes auto Sheet sync)"
          }
          className={
            isActive
              ? "text-amber-700 border-amber-200 hover:bg-amber-50 hover:border-amber-300"
              : "text-status-success border-emerald-200 hover:bg-emerald-50 hover:border-emerald-300"
          }
        >
          {toggling ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : isActive ? (
            <PowerOff className="h-3.5 w-3.5" />
          ) : (
            <Power className="h-3.5 w-3.5" />
          )}
          {isActive ? "Deactivate" : "Activate"}
        </Button>

        <Button
          type="button"
          variant="ghost"
          size={variant === "compact" ? "sm" : "default"}
          onClick={() => {
            setError(null);
            setConfirmOpen(true);
          }}
          disabled={toggling || deleting}
          aria-label={`Delete ${examTitle}`}
          className="text-status-danger hover:bg-status-danger-bg hover:text-status-danger"
        >
          <Trash2 className="h-3.5 w-3.5" />
          {variant === "workspace" ? "Delete" : null}
        </Button>
      </div>

      {confirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-[2px] animate-fade-in"
          role="dialog"
          aria-modal="true"
          onClick={() => !deleting && setConfirmOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-[#E5E7EB] bg-white p-6 shadow-elevated space-y-4 animate-scale-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-status-danger-bg text-status-danger">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-serif text-lg font-bold text-navy">
                    Delete Examination?
                  </h3>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    You are about to permanently delete{" "}
                    <strong className="text-navy">{examTitle}</strong>
                    {registrationCount > 0
                      ? ` along with ${registrationCount} synced registration(s) and dispatch logs.`
                      : "."}{" "}
                    Your Google Sheet will remain untouched.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmOpen(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-navy"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {error && (
              <div className="rounded-md border border-red-200 bg-status-danger-bg px-3 py-2 text-xs text-status-danger">
                {error}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#E5E7EB]">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={deleting}
                onClick={() => setConfirmOpen(false)}
              >
                Cancel
              </Button>
              {isActive && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={deleting}
                  onClick={async () => {
                    setConfirmOpen(false);
                    await handleToggleStatus();
                  }}
                >
                  Deactivate Instead
                </Button>
              )}
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={deleting}
                onClick={() => void handleDelete()}
              >
                {deleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {deleting ? "Deleting..." : "Delete Permanently"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
