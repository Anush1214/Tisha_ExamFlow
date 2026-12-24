"use client";

import * as React from "react";
import { Code2, Sparkles, Type } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

export interface MergeChip {
  token: string;
  label: string;
}

export const STAGE1_EMAIL_CHIPS: MergeChip[] = [
  { token: "{{student_name}}", label: "Student Name" },
  { token: "{{hall_ticket_no}}", label: "Hall Ticket No" },
  { token: "{{exam_title}}", label: "Exam Name" },
  { token: "{{exam_date}}", label: "Exam Date" },
  { token: "{{venue}}", label: "Venue" },
  { token: "{{resource_link}}", label: "Resource Link" },
];

export const STAGE2_EMAIL_CHIPS: MergeChip[] = [
  { token: "{{student_name}}", label: "Student Name" },
  { token: "{{hall_ticket_no}}", label: "Hall Ticket No" },
  { token: "{{exam_title}}", label: "Exam Name" },
  { token: "{{exam_date}}", label: "Exam Date" },
  { token: "{{reporting_time}}", label: "Reporting Time" },
  { token: "{{venue}}", label: "Venue" },
  { token: "{{download_url}}", label: "Download Link" },
];

/**
 * Extracts readable plain-text paragraphs from our generated Trisha HTML email
 * so non-technical staff can edit existing emails without ever seeing HTML tags.
 */
function htmlToSimpleText(html: string): string {
  if (!html) return "";
  // Remove the structured table card block — represented by the "Include Details Card" toggle
  let clean = html.replace(/<table[\s\S]*?<\/table>/gi, "\n");
  clean = clean
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<a[^>]*href="([^"]*)"[^>]*>[\s\S]*?<\/a>/gi, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return clean;
}

function escapeSimple(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * Converts plain-English paragraphs into crisp Trisha-branded HTML email markup
 * (with optional auto-styled Hall Ticket summary box & link button).
 */
export function simpleTextToTrishaHtml(params: {
  plainText: string;
  includeDetailsCard: boolean;
  stage: "STAGE1" | "STAGE2";
}): string {
  const paragraphs = params.plainText
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  const htmlParagraphs = paragraphs.map((p) => {
    const escaped = escapeSimple(p).replace(/\n/g, "<br/>");
    // Auto-hyperlink merge-tag URLs cleanly
    const linked = escaped.replace(
      /(\{\{resource_link\}\}|\{\{download_url\}\})/g,
      (token) =>
        `<a href="${token}" style="color:#D98218;font-weight:600;">${
          token === "{{download_url}}" ? "Download Hall Ticket" : "Open Resource"
        }</a>`
    );
    return `<p style="margin:0 0 12px;">${linked}</p>`;
  });

  const detailsCard =
    params.stage === "STAGE1"
      ? `<table role="presentation" cellspacing="0" cellpadding="0" style="width:100%;border:1px solid #F5D08A;background:#FFF8EB;border-radius:8px;margin:16px 0;font-size:13px;">
  <tr><td style="padding:10px 14px;border-bottom:1px solid #F5D08A;color:#9A5B0D;width:40%;">Hall Ticket / Reg No</td><td style="padding:10px 14px;border-bottom:1px solid #F5D08A;font-weight:700;font-family:monospace;color:#0B1F3A;">{{hall_ticket_no}}</td></tr>
  <tr><td style="padding:10px 14px;border-bottom:1px solid #F5D08A;color:#9A5B0D;">Exam Date</td><td style="padding:10px 14px;border-bottom:1px solid #F5D08A;font-weight:600;color:#0B1F3A;">{{exam_date}}</td></tr>
  <tr><td style="padding:10px 14px;color:#9A5B0D;">Venue</td><td style="padding:10px 14px;font-weight:600;color:#0B1F3A;">{{venue}}</td></tr>
</table>`
      : `<table role="presentation" cellspacing="0" cellpadding="0" style="width:100%;border:1px solid #F5D08A;background:#FFF8EB;border-radius:8px;margin:16px 0;font-size:13px;">
  <tr><td style="padding:10px 14px;border-bottom:1px solid #F5D08A;color:#9A5B0D;width:38%;">Hall Ticket No</td><td style="padding:10px 14px;border-bottom:1px solid #F5D08A;font-weight:700;font-family:monospace;color:#0B1F3A;">{{hall_ticket_no}}</td></tr>
  <tr><td style="padding:10px 14px;border-bottom:1px solid #F5D08A;color:#9A5B0D;">Exam Date</td><td style="padding:10px 14px;border-bottom:1px solid #F5D08A;font-weight:600;color:#0B1F3A;">{{exam_date}}</td></tr>
  <tr><td style="padding:10px 14px;border-bottom:1px solid #F5D08A;color:#9A5B0D;">Reporting Time</td><td style="padding:10px 14px;border-bottom:1px solid #F5D08A;font-weight:600;color:#0B1F3A;">{{reporting_time}}</td></tr>
  <tr><td style="padding:10px 14px;color:#9A5B0D;">Venue</td><td style="padding:10px 14px;font-weight:600;color:#0B1F3A;">{{venue}}</td></tr>
</table>`;

  if (!params.includeDetailsCard) {
    return htmlParagraphs.join("\n");
  }

  // Insert the details card neatly right after the first two paragraphs (greeting + intro)
  const insertAt = Math.min(2, htmlParagraphs.length);
  return [
    ...htmlParagraphs.slice(0, insertAt),
    detailsCard,
    ...htmlParagraphs.slice(insertAt),
  ].join("\n");
}

export function VisualEmailComposer({
  valueHtml,
  onChangeHtml,
  stage,
  label = "Message Body",
}: {
  valueHtml: string;
  onChangeHtml: (newHtml: string) => void;
  stage: "STAGE1" | "STAGE2";
  label?: string;
}) {
  const [advancedMode, setAdvancedMode] = React.useState(false);
  const [plainText, setPlainText] = React.useState(() => htmlToSimpleText(valueHtml));
  const [includeDetailsCard, setIncludeDetailsCard] = React.useState(() =>
    valueHtml.includes("<table")
  );
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);

  // Sync simple text when switching between Stage 1 / Stage 2 tabs
  const stageRef = React.useRef(stage);
  React.useEffect(() => {
    if (stageRef.current !== stage) {
      stageRef.current = stage;
      setPlainText(htmlToSimpleText(valueHtml));
      setIncludeDetailsCard(valueHtml.includes("<table"));
      setAdvancedMode(false);
    }
  }, [stage, valueHtml]);

  const chips = stage === "STAGE1" ? STAGE1_EMAIL_CHIPS : STAGE2_EMAIL_CHIPS;

  const commitSimple = (nextText: string, nextCard: boolean) => {
    setPlainText(nextText);
    setIncludeDetailsCard(nextCard);
    onChangeHtml(
      simpleTextToTrishaHtml({
        plainText: nextText,
        includeDetailsCard: nextCard,
        stage,
      })
    );
  };

  const insertToken = (token: string) => {
    const el = textareaRef.current;
    if (advancedMode) {
      if (!el) {
        onChangeHtml(`${valueHtml}${token}`);
        return;
      }
      const start = el.selectionStart ?? valueHtml.length;
      const end = el.selectionEnd ?? valueHtml.length;
      const updated = `${valueHtml.slice(0, start)}${token}${valueHtml.slice(end)}`;
      onChangeHtml(updated);
      requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(start + token.length, start + token.length);
      });
      return;
    }

    if (!el) {
      commitSimple(`${plainText} ${token}`, includeDetailsCard);
      return;
    }
    const start = el.selectionStart ?? plainText.length;
    const end = el.selectionEnd ?? plainText.length;
    const updated = `${plainText.slice(0, start)}${token}${plainText.slice(end)}`;
    commitSimple(updated, includeDetailsCard);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + token.length, start + token.length);
    });
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label className="flex items-center gap-1.5">
          {advancedMode ? (
            <Code2 className="h-3.5 w-3.5 text-slate-500" />
          ) : (
            <Type className="h-3.5 w-3.5 text-gold-dark" />
          )}
          {advancedMode ? "HTML Body (Advanced)" : `${label} (Write in Plain English)`}
        </Label>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 px-2 text-[11px] text-slate-500 hover:text-navy"
          onClick={() => {
            if (advancedMode) {
              setPlainText(htmlToSimpleText(valueHtml));
              setIncludeDetailsCard(valueHtml.includes("<table"));
              setAdvancedMode(false);
            } else {
              setAdvancedMode(true);
            }
          }}
        >
          {advancedMode ? "Switch to Simple Editor" : "Advanced HTML"}
        </Button>
      </div>

      {/* Clickable Insert Chips */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] text-slate-500 mr-0.5 flex items-center gap-1">
          <Sparkles className="h-3 w-3 text-gold-dark" />
          Insert:
        </span>
        {chips.map((chip) => (
          <button
            key={chip.token}
            type="button"
            onClick={() => insertToken(chip.token)}
            className="rounded-full border border-gold-border bg-gold-soft px-2.5 py-0.5 text-[11px] font-medium text-gold-dark hover:bg-gold-tint transition-colors"
          >
            + {chip.label}
          </button>
        ))}
      </div>

      {!advancedMode ? (
        <>
          <textarea
            ref={textareaRef}
            rows={7}
            placeholder="Write your message in plain English. Press Enter twice for a new paragraph..."
            className="w-full rounded-md border border-[#D1D5DB] bg-white px-3.5 py-2.5 text-sm leading-relaxed text-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
            value={plainText}
            onChange={(e) => commitSimple(e.target.value, includeDetailsCard)}
          />
          <label className="inline-flex items-center gap-2 text-xs font-medium text-navy cursor-pointer">
            <input
              type="checkbox"
              checked={includeDetailsCard}
              onChange={(e) => commitSimple(plainText, e.target.checked)}
              className="rounded border-slate-300"
            />
            Automatically include the gold Exam Details Box (Hall Ticket No, Date, Venue
            {stage === "STAGE2" ? ", Reporting Time" : ""})
          </label>
        </>
      ) : (
        <textarea
          ref={textareaRef}
          rows={9}
          className="w-full rounded-md border border-[#D1D5DB] bg-navy-950 px-3 py-2 font-code text-xs text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
          value={valueHtml}
          onChange={(e) => onChangeHtml(e.target.value)}
        />
      )}
    </div>
  );
}
