export const DEFAULT_CONFIRM_EMAIL_SUBJECT =
  "Registration Confirmed: {{exam_title}} — {{hall_ticket_no}}";

export const DEFAULT_CONFIRM_EMAIL_BODY = `<p style="margin:0 0 12px;">Dear <strong>{{student_name}}</strong>,</p>
<p style="margin:0 0 14px;">
  Thank you for registering for <strong>{{exam_title}}</strong> conducted by Trisha Group of Institutions.
  Your registration has been received and confirmed.
</p>
<table role="presentation" cellspacing="0" cellpadding="0" style="width:100%;border:1px solid #F5D08A;background:#FFF8EB;border-radius:8px;margin:16px 0;font-size:13px;">
  <tr><td style="padding:10px 14px;border-bottom:1px solid #F5D08A;color:#9A5B0D;width:40%;">Hall Ticket / Reg No</td><td style="padding:10px 14px;border-bottom:1px solid #F5D08A;font-weight:700;font-family:monospace;color:#0B1F3A;">{{hall_ticket_no}}</td></tr>
  <tr><td style="padding:10px 14px;border-bottom:1px solid #F5D08A;color:#9A5B0D;">Exam Date</td><td style="padding:10px 14px;border-bottom:1px solid #F5D08A;font-weight:600;color:#0B1F3A;">{{exam_date}}</td></tr>
  <tr><td style="padding:10px 14px;color:#9A5B0D;">Venue</td><td style="padding:10px 14px;font-weight:600;color:#0B1F3A;">{{venue}}</td></tr>
</table>
<p style="margin:0 0 12px;">
  Your official Hall Ticket will be sent to you before the examination date.
</p>
<p style="margin:0;">
  Preparation / PYQ Resource: <a href="{{resource_link}}" style="color:#D98218;font-weight:600;">{{resource_link}}</a>
</p>`;

export const DEFAULT_HALL_TICKET_EMAIL_SUBJECT =
  "Hall Ticket Ready: {{exam_title}} — {{hall_ticket_no}}";

export const DEFAULT_HALL_TICKET_EMAIL_BODY = `<p style="margin:0 0 12px;">Dear <strong>{{student_name}}</strong>,</p>
<p style="margin:0 0 14px;">
  Your official Hall Ticket for <strong>{{exam_title}}</strong> is attached to this email.
  Please carry a copy along with a valid school/college photo ID to the examination venue.
</p>
<table role="presentation" cellspacing="0" cellpadding="0" style="width:100%;border:1px solid #F5D08A;background:#FFF8EB;border-radius:8px;margin:16px 0;font-size:13px;">
  <tr><td style="padding:10px 14px;border-bottom:1px solid #F5D08A;color:#9A5B0D;width:38%;">Hall Ticket No</td><td style="padding:10px 14px;border-bottom:1px solid #F5D08A;font-weight:700;font-family:monospace;color:#0B1F3A;">{{hall_ticket_no}}</td></tr>
  <tr><td style="padding:10px 14px;border-bottom:1px solid #F5D08A;color:#9A5B0D;">Exam Date</td><td style="padding:10px 14px;border-bottom:1px solid #F5D08A;font-weight:600;color:#0B1F3A;">{{exam_date}}</td></tr>
  <tr><td style="padding:10px 14px;border-bottom:1px solid #F5D08A;color:#9A5B0D;">Reporting Time</td><td style="padding:10px 14px;border-bottom:1px solid #F5D08A;font-weight:600;color:#0B1F3A;">{{reporting_time}}</td></tr>
  <tr><td style="padding:10px 14px;color:#9A5B0D;">Venue</td><td style="padding:10px 14px;font-weight:600;color:#0B1F3A;">{{venue}}</td></tr>
</table>
<p style="margin:0;">
  Direct Download: <a href="{{download_url}}" style="color:#D98218;font-weight:600;">Download Hall Ticket</a>
</p>`;

export const DEFAULT_WA_CONFIRM_PREVIEW = `Dear *{{body_1}}*,

Your registration is confirmed!

*Hall Ticket / Reg No:* {{body_2}}
*Exam & Venue:* {{body_3}}
*Resource / Instructions:* {{body_4}}

— *Trisha Group of Institutions*`;

export const DEFAULT_WA_HALL_TICKET_PREVIEW = `Dear *{{body_1}}*,

Your official Hall Ticket is attached above.

*Hall Ticket No:* {{body_2}}
*Exam & Venue:* {{body_3}}
*Reporting & Instructions:* {{body_4}}

All the best!
— *Trisha Group of Institutions*`;

export function renderClientMergeTags(
  template: string,
  values: Record<string, string | null | undefined>
): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key: string) => {
    const raw = values[key];
    return raw !== null && raw !== undefined ? String(raw) : "";
  });
}

/**
 * Converts positional Meta/MSG91 template placeholders (`{{1}}`, `{{2}}`, `{{3}}`, `{{4}}`)
 * into `{{body_1}}`..`{{body_4}}` so live previews display exact real MSG91 wording.
 */
export function normalizePositionalWaTags(rawMetaText: string): string {
  return rawMetaText
    .replace(/\{\{\s*1\s*\}\}/g, "{{body_1}}")
    .replace(/\{\{\s*2\s*\}\}/g, "{{body_2}}")
    .replace(/\{\{\s*3\s*\}\}/g, "{{body_3}}")
    .replace(/\{\{\s*4\s*\}\}/g, "{{body_4}}");
}
