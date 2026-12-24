"use client";

import * as React from "react";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  ShieldCheck,
  ShieldAlert,
  Loader2,
  FileDown,
} from "lucide-react";
import { TrishaLogo } from "@/components/brand/trisha-logo";
import { Badge } from "@/components/ui/badge";
import { DEFAULT_INSTITUTION } from "@/lib/constants";
import { formatIST } from "@/lib/utils";
import type { StudentMarksData } from "@/lib/marks-report-defaults";

interface ReportVerifyResponse {
  valid: boolean;
  message?: string;
  exam?: {
    id: string;
    title: string;
    campus: string;
    examDate: string | null;
    helpline: string | null;
  };
  candidate?: {
    hallTicketNo: string;
    fullName: string;
    centre: string;
    classOrCategory: string;
    schoolOrCollege: string;
  };
  marks?: StudentMarksData;
  reportPublicUrl?: string | null;
}

function ReportVerifyContent() {
  const searchParams = useSearchParams();
  const exam = searchParams.get("exam") ?? "";
  const reg = searchParams.get("reg") ?? "";
  const sig = searchParams.get("sig") ?? "";

  const [loading, setLoading] = React.useState(true);
  const [data, setData] = React.useState<ReportVerifyResponse | null>(null);

  React.useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const qs = new URLSearchParams({ exam, reg, sig }).toString();
        const res = await fetch(`/api/report-verify?${qs}`, { cache: "no-store" });
        const json = (await res.json()) as ReportVerifyResponse;
        if (active) setData(json);
      } catch {
        if (active) {
          setData({
            valid: false,
            message: "Network error while loading your digital scorecard.",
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

  const marks = data?.marks;
  const hasMatrix =
    Array.isArray(marks?.attemptLabels) &&
    marks!.attemptLabels!.length > 0 &&
    Array.isArray(marks?.matrixRows) &&
    marks!.matrixRows!.length > 0;

  return (
    <div className="min-h-screen bg-canvas flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-2xl space-y-5">
        <div className="flex flex-col items-center text-center gap-2">
          <TrishaLogo size="lg" variant="light" />
          <div className="font-serif text-xl font-bold text-navy">
            {DEFAULT_INSTITUTION.name}
          </div>
          <p className="text-xs text-slate-500">
            Official Digital Scorecard Verification
          </p>
        </div>

        {loading ? (
          <div className="trisha-surface p-10 flex flex-col items-center gap-3 text-sm text-slate-600">
            <Loader2 className="h-6 w-6 animate-spin text-gold-dark" />
            Loading verified digital scorecard...
          </div>
        ) : !data?.valid || !data.candidate || !data.exam || !marks ? (
          <div className="rounded-xl border-2 border-red-300 bg-status-danger-bg p-6 text-center space-y-3 shadow-card">
            <ShieldAlert className="h-12 w-12 text-status-danger mx-auto" />
            <h2 className="font-serif text-xl font-bold text-status-danger">
              Invalid or Unavailable Scorecard
            </h2>
            <p className="text-sm text-red-900">
              {data?.message || "This scorecard QR code could not be verified."}
            </p>
          </div>
        ) : (
          <div className="rounded-xl border-2 border-navy bg-white shadow-card overflow-hidden">
            {/* Official Verified Banner */}
            <div className="bg-navy px-5 py-4 text-white flex flex-wrap items-center justify-between gap-2 border-b-4 border-gold">
              <div className="flex items-center gap-2 font-semibold text-sm">
                <ShieldCheck className="h-5 w-5 text-gold" />
                <span>OFFICIAL VERIFIED SCORECARD</span>
              </div>
              <Badge className="bg-emerald-600/90 text-white border-emerald-400/50">
                HMAC VERIFIED
              </Badge>
            </div>

            <div className="p-5 space-y-5">
              {/* Student Identity Box */}
              <div className="rounded-lg bg-gold-soft border border-gold-border p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-widest text-gold-dark">
                    {data.exam.title}
                  </div>
                  <div className="font-serif text-xl font-bold text-navy mt-0.5">
                    {data.candidate.fullName}
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5">
                    {data.candidate.classOrCategory} &middot; {data.candidate.schoolOrCollege}
                  </div>
                </div>
                <div className="sm:text-right">
                  <div className="text-[10px] font-semibold uppercase tracking-widest text-slate-500">
                    Hall Ticket No
                  </div>
                  <div className="font-code text-lg font-bold text-navy">
                    {data.candidate.hallTicketNo}
                  </div>
                  {data.exam.examDate && (
                    <div className="text-[11px] text-slate-500">
                      {formatIST(data.exam.examDate)}
                    </div>
                  )}
                </div>
              </div>

              {/* Marks Table — Multi-Attempt Matrix OR Standard Table */}
              <div className="overflow-x-auto rounded-lg border border-navy/40">
                {hasMatrix ? (
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="bg-[#F29D5E] text-black">
                        <th className="border border-black/60 px-2.5 py-2 text-center font-serif" rowSpan={2}>
                          PAPER
                        </th>
                        <th className="border border-black/60 px-3 py-2 text-left font-serif" rowSpan={2}>
                          SUBJECT
                        </th>
                        {marks.attemptLabels!.map((att) => (
                          <th
                            key={att}
                            colSpan={2}
                            className="border border-black/60 px-2.5 py-1.5 text-center font-serif font-bold"
                          >
                            {att}
                          </th>
                        ))}
                      </tr>
                      <tr className="bg-[#F29D5E] text-black">
                        {marks.attemptLabels!.map((att) => (
                          <React.Fragment key={att}>
                            <th className="border border-black/60 px-2 py-1 text-center text-[10px] font-serif">
                              MAX MARKS
                            </th>
                            <th className="border border-black/60 px-2 py-1 text-center text-[10px] font-serif">
                              MARKS SECURED
                            </th>
                          </React.Fragment>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="bg-white">
                      {marks.matrixRows!.map((row) => (
                        <tr key={row.paper}>
                          <td className="border border-black/40 px-2.5 py-2 text-center whitespace-nowrap">
                            {row.paper}
                          </td>
                          <td className="border border-black/40 px-3 py-2 font-medium text-navy">
                            {row.subject}
                          </td>
                          {marks.attemptLabels!.map((att) => {
                            const cell = row.cells[att] ?? { max: "—", secured: "—" };
                            const isAbsent = /^(absent|ab)$/i.test((cell.secured || "").trim());
                            return (
                              <React.Fragment key={att}>
                                <td className="border border-black/40 px-2 py-2 text-center text-slate-700">
                                  {cell.max || "—"}
                                </td>
                                <td
                                  className={`border border-black/40 px-2 py-2 text-center ${
                                    isAbsent ? "font-bold text-status-danger" : "text-navy"
                                  }`}
                                >
                                  {cell.secured || "—"}
                                </td>
                              </React.Fragment>
                            );
                          })}
                        </tr>
                      ))}
                      <tr className="bg-slate-50 font-bold text-black">
                        <td
                          colSpan={2}
                          className="border border-black/60 px-3 py-2.5 text-center font-serif"
                        >
                          GRAND TOTAL
                        </td>
                        {marks.attemptLabels!.map((att) => {
                          const tot = marks.attemptTotals?.[att] ?? {
                            maxTotal: "—",
                            securedTotal: "—",
                          };
                          return (
                            <React.Fragment key={att}>
                              <td className="border border-black/60 px-2 py-2.5 text-center">
                                {tot.maxTotal}
                              </td>
                              <td className="border border-black/60 px-2 py-2.5 text-center">
                                {tot.securedTotal}
                              </td>
                            </React.Fragment>
                          );
                        })}
                      </tr>
                    </tbody>
                  </table>
                ) : (
                  <table className="w-full text-xs border-collapse">
                    <thead className="bg-navy text-white">
                      <tr>
                        <th className="px-3 py-2.5 text-left">Subject / Section</th>
                        <th className="px-3 py-2.5 text-right">Marks Obtained</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB] bg-white">
                      {(marks.subjects.length > 0
                        ? marks.subjects
                        : [{ name: "Overall Score", scored: marks.total, max: marks.maxTotal }]
                      ).map((s, idx) => (
                        <tr key={`${s.name}-${idx}`}>
                          <td className="px-3 py-2.5 font-medium text-navy">{s.name}</td>
                          <td className="px-3 py-2.5 text-right font-semibold text-navy">
                            {s.max ? `${s.scored} / ${s.max}` : s.scored}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              {/* Overall KPI Summary */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {[
                  {
                    label: "Total Marks",
                    value: marks.maxTotal ? `${marks.total} / ${marks.maxTotal}` : marks.total,
                  },
                  { label: "Percentage", value: marks.percentage || "—" },
                  { label: "Grade", value: marks.grade || "—" },
                  {
                    label: "Rank / Result",
                    value:
                      [marks.rank ? `#${marks.rank}` : "", marks.resultStatus || ""]
                        .filter(Boolean)
                        .join(" ") || "—",
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-lg bg-gold-soft border border-gold-border px-3 py-2.5 text-center"
                  >
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      {item.label}
                    </div>
                    <div className="font-bold text-sm text-navy mt-0.5">{item.value}</div>
                  </div>
                ))}
              </div>

              {marks.remarks && (
                <p className="text-xs text-slate-600">
                  <strong>Remarks:</strong> {marks.remarks}
                </p>
              )}

              {data.reportPublicUrl && (
                <div className="pt-1 text-center">
                  <a
                    href={data.reportPublicUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-navy px-4 py-2 text-xs font-semibold text-white hover:bg-navy-hover transition-colors"
                  >
                    <FileDown className="h-3.5 w-3.5" />
                    Download Official PDF Scorecard
                  </a>
                </div>
              )}
            </div>

            <div className="bg-canvas border-t border-[#E5E7EB] px-5 py-3 text-center text-[11px] text-slate-500">
              {DEFAULT_INSTITUTION.address} &middot; Helpline:{" "}
              {data.exam.helpline || DEFAULT_INSTITUTION.helplinePhones}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ReportVerifyPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-canvas text-sm text-navy">
          Loading digital scorecard...
        </div>
      }
    >
      <ReportVerifyContent />
    </Suspense>
  );
}
