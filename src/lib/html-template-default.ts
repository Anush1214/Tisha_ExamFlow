export const DEFAULT_HTML_TEMPLATE = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<style>
  @page { size: A4; margin: 14mm; }
  body { font-family: 'Segoe UI', Arial, sans-serif; color: #0B1F3A; margin: 0; background: #fff; }
  .card { border: 2px solid #0B1F3A; border-radius: 8px; overflow: hidden; }
  .header { background: #0B1F3A; color: #fff; padding: 20px 26px; border-bottom: 5px solid #D98218; display: flex; justify-content: space-between; align-items: center; }
  .brand-kicker { font-size: 10px; letter-spacing: 2px; text-transform: uppercase; color: #FEF3C7; font-weight: 700; }
  .brand-title { font-family: Georgia, serif; font-size: 24px; font-weight: 700; margin: 4px 0 2px; }
  .exam-badge { background: #D98218; color: #fff; padding: 6px 14px; border-radius: 4px; font-weight: 700; font-size: 12px; text-transform: uppercase; }
  .body { padding: 22px 26px; }
  .top-row { display: flex; justify-content: space-between; align-items: flex-start; gap: 20px; border-bottom: 1px dashed #CBD5E1; padding-bottom: 18px; margin-bottom: 18px; }
  .ht-box { background: #FFF8EB; border: 1.5px solid #D98218; border-radius: 6px; padding: 10px 16px; display: inline-block; margin-bottom: 12px; }
  .ht-label { font-size: 10px; text-transform: uppercase; letter-spacing: 1.2px; color: #9A5B0D; font-weight: 700; }
  .ht-value { font-family: 'Courier New', monospace; font-size: 20px; font-weight: 700; color: #0B1F3A; margin-top: 2px; }
  .qr-box { text-align: center; border: 1px solid #E5E7EB; border-radius: 8px; padding: 8px; }
  .qr-box img { width: 112px; height: 112px; display: block; }
  table.grid { width: 100%; border-collapse: collapse; margin-top: 6px; font-size: 13px; }
  table.grid td { border: 1px solid #CBD5E1; padding: 10px 12px; }
  table.grid td.lbl { width: 28%; background: #FAF8F5; color: #475569; font-weight: 600; font-size: 11px; text-transform: uppercase; }
  .instructions { margin-top: 18px; background: #FAF8F5; border: 1px solid #E5E7EB; border-radius: 6px; padding: 14px 18px; font-size: 11.5px; color: #334155; }
  .signatures { display: flex; justify-content: space-between; margin-top: 42px; }
  .sig-col { width: 40%; text-align: center; border-top: 1px solid #0B1F3A; padding-top: 6px; font-size: 11.5px; font-weight: 600; }
  .footer { background: #FFF8EB; border-top: 1px solid #F5D08A; padding: 12px 26px; font-size: 10.5px; color: #475569; text-align: center; }
</style>
</head>
<body>
  <div class="card">
    <div class="header">
      <div>
        <div class="brand-kicker">{{institution_name}}</div>
        <div class="brand-title">{{exam_title}}</div>
        <div style="font-size:11px;color:#E2E8F0;">{{campus}}</div>
      </div>
      <div class="exam-badge">Official Admit Card</div>
    </div>
    <div class="body">
      <div class="top-row">
        <div>
          <div class="ht-box">
            <div class="ht-label">Hall Ticket Number</div>
            <div class="ht-value">{{hall_ticket_no}}</div>
          </div>
          <div style="font-size:18px;font-weight:700;">{{student_name}}</div>
          <div style="font-size:12.5px;color:#475569;margin-top:3px;">{{class}} &middot; {{school}}</div>
        </div>
        {{#if include_qr}}
        <div class="qr-box">
          <img src="{{qr_data_uri}}" alt="QR Code" />
          <div style="font-size:9px;color:#64748B;margin-top:4px;font-weight:600;">GATE QR</div>
        </div>
        {{/if}}
      </div>
      <table class="grid">
        <tr><td class="lbl">Exam Date</td><td>{{exam_date}}</td></tr>
        <tr><td class="lbl">Reporting Time</td><td>{{reporting_time}}</td></tr>
        <tr><td class="lbl">Centre</td><td>{{centre}}</td></tr>
        <tr><td class="lbl">Venue</td><td>{{venue}}</td></tr>
        <tr><td class="lbl">Contact</td><td>{{student_phone}}</td></tr>
        <tr><td class="lbl">Helpline</td><td>{{helpline}}</td></tr>
      </table>
      <div class="instructions">
        <strong>Instructions:</strong> Carry this printed Hall Ticket and valid photo ID. Report 30 minutes early. Mobile phones and smartwatches are strictly prohibited.
      </div>
      <div class="signatures">
        <div class="sig-col">Candidate Signature</div>
        <div class="sig-col">Controller of Examinations / Principal</div>
      </div>
    </div>
    <div class="footer">{{institution_name}} &middot; {{institution_address}} &middot; Helpline: {{helpline}}</div>
  </div>
</body>
</html>`;
