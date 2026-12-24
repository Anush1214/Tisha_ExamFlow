"use client";

import * as React from "react";
import Link from "next/link";
import { Send, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export interface WorkspaceRegistrationRow {
  id: string;
  sheetRowIndex: number;
  isDuplicate: boolean;
  duplicateOfRow: number | null;
  hallTicketNo: string | null;
  fullName: string;
  email: string | null;
  studentPhoneE164: string | null;
  ackEmailStatus: string | null;
  ackWaStatus: string | null;
  htEmailStatus: string | null;
  htStudentWaStatus: string | null;
  gateAttendance: "PENDING" | "PRESENT";
}

export function RegistrationsTable({
  examId,
  rows,
}: {
  examId: string;
  rows: WorkspaceRegistrationRow[];
}) {
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());

  const eligibleIds = React.useMemo(
    () => rows.filter((r) => !r.isDuplicate && Boolean(r.hallTicketNo)).map((r) => r.id),
    [rows]
  );

  const allEligibleSelected =
    eligibleIds.length > 0 && eligibleIds.every((id) => selectedIds.has(id));

  const toggleAll = () => {
    if (allEligibleSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(eligibleIds));
    }
  };

  const toggleOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectedList = Array.from(selectedIds);
  const dispatchSelectedHref =
    selectedList.length > 0
      ? `/exams/${examId}/dispatch?selected=${encodeURIComponent(selectedList.join(","))}`
      : `/exams/${examId}/dispatch`;

  if (rows.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-[#D1D5DB] bg-canvas/70 p-8 text-center text-sm text-slate-500">
        No registrations synced yet. Share the Google Sheet with your Service Account bot and click <strong>Sync Sheet Now</strong>.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {selectedList.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-gold-border bg-gold-soft px-4 py-2.5 text-xs">
          <div className="font-semibold text-navy">
            {selectedList.length} student{selectedList.length === 1 ? "" : "s"} selected for custom Hall Ticket dispatch
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSelectedIds(new Set())}
            >
              <X className="h-3.5 w-3.5" /> Clear
            </Button>
            <Button asChild variant="gold" size="sm">
              <Link href={dispatchSelectedHref}>
                <Send className="h-3.5 w-3.5" />
                Send Hall Tickets to Selected ({selectedList.length})
              </Link>
            </Button>
          </div>
        </div>
      ) : (
        <p className="text-[11px] text-slate-500">
          Optional: check specific students below to send Hall Tickets only to them. By default,{" "}
          <strong>Send Hall Tickets</strong> sends to all eligible registered students.
        </p>
      )}

      <div className="overflow-x-auto rounded-lg border border-[#E5E7EB]">
        <table className="w-full text-xs">
          <thead className="bg-navy text-white">
            <tr>
              <th className="w-10 px-3 py-2.5 text-center">
                <input
                  type="checkbox"
                  checked={allEligibleSelected}
                  onChange={toggleAll}
                  aria-label="Select all eligible students"
                  className="h-3.5 w-3.5 rounded border-white/50 accent-gold cursor-pointer"
                />
              </th>
              <th className="px-3 py-2.5 text-left font-semibold">Row</th>
              <th className="px-3 py-2.5 text-left font-semibold">Hall Ticket No</th>
              <th className="px-3 py-2.5 text-left font-semibold">Student Name</th>
              <th className="px-3 py-2.5 text-left font-semibold">Phone / Email</th>
              <th className="px-3 py-2.5 text-left font-semibold">Stage 1 Confirm</th>
              <th className="px-3 py-2.5 text-left font-semibold">Stage 2 HT</th>
              <th className="px-3 py-2.5 text-left font-semibold">Gate</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E7EB] bg-white">
            {rows.map((r) => {
              const isSelectable = !r.isDuplicate && Boolean(r.hallTicketNo);
              const isChecked = selectedIds.has(r.id);
              return (
                <tr
                  key={r.id}
                  className={
                    r.isDuplicate
                      ? "bg-amber-50/40"
                      : isChecked
                      ? "bg-gold-soft/45"
                      : "hover:bg-canvas/50 transition-colors"
                  }
                >
                  <td className="px-3 py-2.5 text-center">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      disabled={!isSelectable}
                      onChange={() => toggleOne(r.id)}
                      aria-label={`Select ${r.fullName}`}
                      className="h-3.5 w-3.5 rounded border-slate-300 accent-gold cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                    />
                  </td>
                  <td className="px-3 py-2.5 font-code text-slate-500">
                    {r.sheetRowIndex}
                  </td>
                  <td className="px-3 py-2.5 font-code font-semibold text-navy whitespace-nowrap">
                    {r.isDuplicate ? (
                      <Badge variant="warning">REPEAT (Row {r.duplicateOfRow})</Badge>
                    ) : (
                      r.hallTicketNo
                    )}
                  </td>
                  <td className="px-3 py-2.5 font-medium text-navy">{r.fullName}</td>
                  <td className="px-3 py-2.5 text-slate-600">
                    <div className="font-code">{r.studentPhoneE164 || "—"}</div>
                    <div className="text-[11px]">{r.email || "—"}</div>
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <div>E: {r.ackEmailStatus || "—"}</div>
                    <div>WA: {r.ackWaStatus || "—"}</div>
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <div>E: {r.htEmailStatus || "—"}</div>
                    <div>WA: {r.htStudentWaStatus || "—"}</div>
                  </td>
                  <td className="px-3 py-2.5">
                    <Badge
                      variant={r.gateAttendance === "PRESENT" ? "success" : "outline"}
                    >
                      {r.gateAttendance}
                    </Badge>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
