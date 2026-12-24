"use client";

import * as React from "react";
import { FileText, Image as ImageIcon, CheckCheck, Paperclip } from "lucide-react";
import { DEFAULT_INSTITUTION } from "@/lib/constants";
import { renderClientMergeTags } from "@/lib/email-defaults";

/**
 * Formats WhatsApp *bold* syntax safely into React nodes (zero dangerouslySetInnerHTML).
 */
function renderWhatsAppText(text: string): React.ReactNode {
  return text.split("\n").map((line, lineIdx) => {
    const parts = line.split(/(\*[^*]+\*)/g);
    return (
      <React.Fragment key={lineIdx}>
        {parts.map((part, i) =>
          part.startsWith("*") && part.endsWith("*") && part.length > 2 ? (
            <strong key={i} className="font-semibold text-[#111B21]">
              {part.slice(1, -1)}
            </strong>
          ) : (
            <React.Fragment key={i}>{part}</React.Fragment>
          )
        )}
        {lineIdx < text.split("\n").length - 1 && <br />}
      </React.Fragment>
    );
  });
}

export function WhatsAppBubblePreview({
  title,
  bodyTemplate,
  variables,
  attachmentFormat,
  attachmentFilename,
  senderName = "Trisha Group of Institutions",
}: {
  title?: string;
  bodyTemplate: string;
  variables: {
    body_1: string;
    body_2: string;
    body_3: string;
    body_4: string;
  };
  attachmentFormat?: "NONE" | "PDF" | "IMAGE";
  attachmentFilename?: string;
  senderName?: string;
}) {
  const rendered = renderClientMergeTags(bodyTemplate, variables);

  return (
    <div className="rounded-xl border border-[#D1D5DB] overflow-hidden bg-[#EFEAE2] shadow-sm">
      {/* Fake WhatsApp Header */}
      <div className="flex items-center gap-2.5 bg-[#075E54] px-4 py-2.5 text-white">
        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 text-xs font-bold">
          TG
        </div>
        <div className="min-w-0">
          <div className="text-xs font-semibold truncate">{senderName}</div>
          <div className="text-[10px] text-emerald-100/90">
            {title || "WhatsApp Business Account • Verified"}
          </div>
        </div>
      </div>

      {/* Chat Area */}
      <div className="p-4">
        <div className="max-w-[92%] rounded-lg rounded-tl-none bg-white p-2.5 shadow-sm text-[12.5px] leading-relaxed text-[#111B21] space-y-2">
          {attachmentFormat === "PDF" && (
            <div className="flex items-center gap-2.5 rounded-md border border-[#E5E7EB] bg-[#F8FAFC] p-2.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-red-100 text-red-700">
                <FileText className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-navy truncate">
                  {attachmentFilename || "DISHA26-KAT-100001.pdf"}
                </div>
                <div className="text-[10px] text-slate-500">
                  PDF Document • application/pdf
                </div>
              </div>
            </div>
          )}

          {attachmentFormat === "IMAGE" && (
            <div className="flex flex-col items-center justify-center gap-1.5 rounded-md border border-[#E5E7EB] bg-navy/5 p-5 text-center">
              <ImageIcon className="h-8 w-8 text-gold-dark" />
              <div className="text-xs font-semibold text-navy">
                {attachmentFilename || "DISHA26-KAT-100001.png"}
              </div>
              <div className="text-[10px] text-slate-500">
                PNG Image Attachment • image/png
              </div>
            </div>
          )}

          <div className="px-1 whitespace-pre-wrap break-words">
            {renderWhatsAppText(rendered)}
          </div>

          <div className="flex items-center justify-end gap-1 text-[10px] text-slate-400">
            <span>10:30 AM</span>
            <CheckCheck className="h-3.5 w-3.5 text-[#53BDEB]" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function EmailCardPreview({
  subjectTemplate,
  bodyHtmlTemplate,
  title,
  values,
  attachmentName,
  helpline,
}: {
  subjectTemplate: string;
  bodyHtmlTemplate: string;
  title: string;
  values: Record<string, string>;
  attachmentName?: string | null;
  helpline?: string | null;
}) {
  const renderedSubject = renderClientMergeTags(subjectTemplate, values);
  const renderedBody = renderClientMergeTags(bodyHtmlTemplate, values);

  const srcDoc = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8" /></head>
<body style="margin:0;padding:12px;background:#FAF8F5;font-family:'Segoe UI',Arial,sans-serif;color:#0B1F3A;">
  <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #E5E7EB;border-radius:10px;overflow:hidden;">
    <div style="background:#0B1F3A;padding:16px 20px;border-bottom:4px solid #D98218;">
      <div style="font-size:10px;letter-spacing:1.5px;text-transform:uppercase;color:#FEF3C7;font-weight:700;">Trisha Group of Institutions</div>
      <div style="font-family:Georgia,serif;font-size:18px;color:#fff;font-weight:700;margin-top:3px;">${title}</div>
    </div>
    <div style="padding:18px 20px;font-size:13px;line-height:1.6;color:#1E293B;">
      ${renderedBody}
    </div>
    <div style="background:#FFF8EB;border-top:1px solid #F5D08A;padding:12px 20px;font-size:11px;color:#475569;">
      <strong style="color:#0B1F3A;">Trisha Group of Institutions</strong> &middot; Helpline: ${helpline || DEFAULT_INSTITUTION.helplinePhones}
    </div>
  </div>
</body>
</html>`;

  return (
    <div className="rounded-xl border border-[#D1D5DB] bg-white overflow-hidden shadow-sm">
      <div className="border-b border-[#E5E7EB] bg-canvas px-4 py-2.5 space-y-1">
        <div className="text-[11px] text-slate-500">
          Subject:{" "}
          <span className="font-semibold text-navy">{renderedSubject || "—"}</span>
        </div>
        {attachmentName && (
          <div className="inline-flex items-center gap-1.5 rounded-full border border-gold-border bg-gold-soft px-2.5 py-0.5 text-[11px] font-medium text-gold-dark">
            <Paperclip className="h-3 w-3" />
            Attachment: <span className="font-code">{attachmentName}</span>
          </div>
        )}
      </div>
      <iframe
        title={`Email Preview: ${title}`}
        srcDoc={srcDoc}
        sandbox=""
        className="h-[340px] w-full border-0 bg-[#FAF8F5]"
      />
    </div>
  );
}
