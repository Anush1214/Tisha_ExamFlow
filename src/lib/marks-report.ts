import fs from "fs";
import path from "path";
import sharp, { type OverlayOptions } from "sharp";
import { PDFDocument, PDFName, PDFString, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { buildVerifyUrl } from "@/lib/crypto";
import { DEFAULT_INSTITUTION } from "@/lib/constants";
import { A4_HEIGHT_PT, A4_PNG_HEIGHT, A4_PNG_WIDTH, A4_WIDTH_PT, generateQrPngBuffer } from "@/lib/pdf-generator";
import type { TemplateFieldConfig } from "@/lib/template-defaults";
import { formatIST } from "@/lib/utils";

export interface SubjectMark {
  name: string;
  scored: string;
  max?: string;
}

export interface AttemptCell {
  max?: string;
  secured: string;
}

export interface MatrixPaperRow {
  paper: string;
  subject: string;
  cells: Record<string, AttemptCell>;
}

export interface StudentMarksData {
  subjects: SubjectMark[];
  total: string;
  maxTotal?: string;
  percentage?: string;
  grade?: string;
  rank?: string;
  resultStatus?: string;
  remarks?: string;
  importedName?: string;
  importedPhone?: string;
  sourceRow: number;
  /** Optional multi-attempt (e.g. Mock 1, Mock 2, Test 1) matrix data */
  attemptLabels?: string[];
  matrixRows?: MatrixPaperRow[];
  attemptTotals?: Record<string, { maxTotal: string; securedTotal: string }>;
}

export type MarksMatchStatus =
  | "VERIFIED"
  | "MISMATCH_NAME"
  | "MISMATCH_PHONE"
  | "DUPLICATE_ROW";

export const REPORT_PLACEHOLDER_FIELDS: Array<{ key: string; label: string; isQr?: boolean }> = [
  { key: "student_name", label: "Candidate Name" },
  { key: "hall_ticket_no", label: "Hall Ticket No" },
  { key: "class", label: "Class / Category" },
  { key: "school", label: "School / College" },
  { key: "centre", label: "Exam Centre" },
  { key: "total_marks", label: "Total Marks" },
  { key: "max_marks", label: "Max Marks" },
  { key: "percentage", label: "Percentage (%)" },
  { key: "grade", label: "Grade" },
  { key: "rank", label: "Rank" },
  { key: "result_status", label: "Result (PASS/FAIL/etc.)" },
  { key: "remarks", label: "Remarks" },
  { key: "subjects_summary", label: "Subjects Summary Line" },
  { key: "exam_title", label: "Exam Title" },
  { key: "exam_date", label: "Exam Date" },
  { key: "qr_code", label: "Verification QR Code", isQr: true },
];

export const DEFAULT_REPORT_FIELDS: TemplateFieldConfig[] = [
  { id: "r_ht", key: "hall_ticket_no", label: "Hall Ticket No", xPct: 10, yPct: 24, fontSize: 14, fontWeight: "bold", color: "#D98218", align: "left", maxWidthPct: 45 },
  { id: "r_name", key: "student_name", label: "Candidate Name", xPct: 10, yPct: 30, fontSize: 15, fontWeight: "bold", color: "#0B1F3A", align: "left", maxWidthPct: 55 },
  { id: "r_total", key: "total_marks", label: "Total Marks", xPct: 10, yPct: 42, fontSize: 16, fontWeight: "bold", color: "#0B1F3A", align: "left", maxWidthPct: 35 },
  { id: "r_pct", key: "percentage", label: "Percentage (%)", xPct: 45, yPct: 42, fontSize: 16, fontWeight: "bold", color: "#15803D", align: "left", maxWidthPct: 25 },
  { id: "r_grade", key: "grade", label: "Grade", xPct: 72, yPct: 42, fontSize: 16, fontWeight: "bold", color: "#D98218", align: "left", maxWidthPct: 20 },
  { id: "r_rank", key: "rank", label: "Rank", xPct: 10, yPct: 50, fontSize: 13, fontWeight: "bold", color: "#0B1F3A", align: "left", maxWidthPct: 35 },
  { id: "r_subj", key: "subjects_summary", label: "Subjects Summary", xPct: 10, yPct: 58, fontSize: 11, fontWeight: "regular", color: "#334155", align: "left", maxWidthPct: 80 },
  { id: "r_qr", key: "qr_code", label: "Verification QR Code", xPct: 76, yPct: 22, fontSize: 12, fontWeight: "regular", color: "#0B1F3A", align: "left", sizePct: 15 },
];

export const DEFAULT_REPORT_EMAIL_SUBJECT = "Final Marks Report: {{exam_title}} — {{hall_ticket_no}}";
export const DEFAULT_REPORT_EMAIL_BODY = `Dear {{student_name}},

Your official Final Marks Report for {{exam_title}} ({{hall_ticket_no}}) is attached to this email.

Total Marks: {{total_marks}}
Percentage: {{percentage}}
Grade: {{grade}}
Rank: {{rank}}

Congratulations and best wishes for your future academic journey!

Warm regards,
Trisha Group of Institutions`;

/**
 * Simple RFC-4180 compliant CSV parser (handles quoted cells and commas inside quotes).
 */
export function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  const text = csvText.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(cell.trim());
        cell = "";
      } else if (ch === "\n") {
        row.push(cell.trim());
        if (row.some((v) => v.length > 0)) rows.push(row);
        row = [];
        cell = "";
      } else {
        cell += ch;
      }
    }
  }
  row.push(cell.trim());
  if (row.some((v) => v.length > 0)) rows.push(row);
  return rows;
}

function normalizeHeader(h: string): string {
  return h.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function normalizeName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "").trim();
}

function last10Digits(phone: string | null | undefined): string {
  const d = (phone || "").replace(/\D/g, "");
  return d.length >= 10 ? d.slice(-10) : d;
}

function namesCompatible(registeredName: string, importedName: string): boolean {
  const a = normalizeName(registeredName);
  const b = normalizeName(importedName);
  if (!a || !b) return true;
  if (a === b) return true;
  // Allow safe substring match when one omits middle/last initial (min 4 chars)
  const shorter = a.length <= b.length ? a : b;
  const longer = a.length > b.length ? a : b;
  if (shorter.length >= 4 && longer.includes(shorter)) return true;
  return false;
}

export interface RawTableMatchSummary {
  matched: Array<{
    registrationId: string;
    hallTicketNo: string;
    registeredName: string;
    marks: StudentMarksData;
    status: MarksMatchStatus;
    note: string | null;
  }>;
  unmatched: Array<{
    sourceRow: number;
    hallTicketNo: string;
    importedName: string;
    reason: string;
  }>;
  headers: string[];
  detectedSubjectColumns: string[];
}

/**
 * Strictly matches marks sheet/CSV rows to registered students.
 * NEVER sends or binds a report to a student if Hall Ticket No, Name, or Phone conflict,
 * or if the same Hall Ticket No appears twice in the marks file.
 */
export function matchMarksRowsToRegistrations(params: {
  rows: string[][];
  registrations: Array<{
    id: string;
    hallTicketNo: string | null;
    fullName: string;
    studentPhoneE164: string | null;
    parentPhoneE164: string | null;
  }>;
}): RawTableMatchSummary {
  const [headerRow, ...dataRows] = params.rows;
  if (!headerRow || headerRow.length === 0) {
    return { matched: [], unmatched: [], headers: [], detectedSubjectColumns: [] };
  }

  const headers = headerRow.map((h) => h.trim());
  const normHeaders = headers.map(normalizeHeader);

  const findCol = (predicates: Array<(h: string) => boolean>) =>
    normHeaders.findIndex((h) => predicates.some((p) => p(h)));

  const htIdx = findCol([
    (h) => h.includes("hall ticket") || h === "ht no" || h === "reg no" || h.includes("register") || h.includes("roll"),
  ]);
  const nameIdx = findCol([
    (h) => h === "name" || h.includes("student name") || h.includes("candidate name") || h === "full name",
  ]);
  const phoneIdx = findCol([
    (h) => h.includes("mobile") || h.includes("phone") || h.includes("contact") || h.includes("whatsapp"),
  ]);
  const totalIdx = findCol([(h) => h === "total" || h === "total marks" || h === "marks obtained" || h === "score"]);
  const maxTotalIdx = findCol([(h) => h === "max" || h === "max marks" || h === "max total" || h === "out of"]);
  const pctIdx = findCol([(h) => h.includes("percent") || h === "pct" || h === "percentage"]);
  const gradeIdx = findCol([(h) => h === "grade" || h.includes("division")]);
  const rankIdx = findCol([(h) => h === "rank" || h.includes("position")]);
  const resultIdx = findCol([(h) => h === "result" || h.includes("status") || h.includes("pass")]);
  const remarksIdx = findCol([(h) => h.includes("remark") || h.includes("comment")]);

  const reserved = new Set(
    [htIdx, nameIdx, phoneIdx, totalIdx, maxTotalIdx, pctIdx, gradeIdx, rankIdx, resultIdx, remarksIdx].filter(
      (i) => i >= 0
    )
  );

  // Exclude timestamp/email/class/school metadata from auto-detected subjects
  const subjectIndices: number[] = [];
  headers.forEach((raw, idx) => {
    if (reserved.has(idx) || !raw) return;
    const nh = normHeaders[idx] ?? "";
    if (
      nh === "timestamp" ||
      nh.includes("email") ||
      nh === "class" ||
      nh.includes("school") ||
      nh.includes("college") ||
      nh.includes("centre") ||
      nh.includes("center") ||
      nh.includes("district") ||
      nh.includes("venue")
    ) {
      return;
    }
    subjectIndices.push(idx);
  });

  const regByHt = new Map<string, (typeof params.registrations)[number]>();
  for (const r of params.registrations) {
    if (r.hallTicketNo) {
      regByHt.set(r.hallTicketNo.trim().toUpperCase(), r);
    }
  }

  // Count occurrences of each Hall Ticket No in the marks import to catch duplicates
  const htCounts = new Map<string, number>();
  for (const row of dataRows) {
    const ht = (htIdx >= 0 ? row[htIdx] : "")?.trim().toUpperCase() || "";
    if (ht) htCounts.set(ht, (htCounts.get(ht) ?? 0) + 1);
  }

  const matched: RawTableMatchSummary["matched"] = [];
  const unmatched: RawTableMatchSummary["unmatched"] = [];

  dataRows.forEach((row, i) => {
    const sourceRow = i + 2;
    const htRaw = (htIdx >= 0 ? row[htIdx] : "")?.trim() || "";
    const htKey = htRaw.toUpperCase();
    const importedName = (nameIdx >= 0 ? row[nameIdx] : "")?.trim() || "";
    const importedPhone = (phoneIdx >= 0 ? row[phoneIdx] : "")?.trim() || "";

    if (!htKey) {
      unmatched.push({
        sourceRow,
        hallTicketNo: "",
        importedName,
        reason: "Missing Hall Ticket No column value.",
      });
      return;
    }

    const reg = regByHt.get(htKey);
    if (!reg) {
      unmatched.push({
        sourceRow,
        hallTicketNo: htRaw,
        importedName,
        reason: "No registered student found with this Hall Ticket No.",
      });
      return;
    }

    const subjects: SubjectMark[] = subjectIndices
      .map((sIdx) => ({
        name: headers[sIdx] ?? `Subject ${sIdx}`,
        scored: (row[sIdx] ?? "").trim(),
      }))
      .filter((s) => s.scored.length > 0);

    // Detect multi-attempt matrix columns such as:
    // "Mock 1 - Accounting", "Mock 1 - Accounting Max", "Accounting (Mock 2)", "Mock 2 - Business Laws (Max)"
    const attemptOrder: string[] = [];
    const paperOrder: string[] = [];
    const paperMap = new Map<string, MatrixPaperRow>();
    const attemptPattern =
      /^(mock\s*\d+|test\s*\d+|internal\s*\d+|paper\s*\d+|term\s*\d+|mid\s*\d+|final)\s*[-:|]\s*(.+)$/i;
    const suffixAttemptPattern =
      /^(.+?)\s*[\(\[]\s*(mock\s*\d+|test\s*\d+|internal\s*\d+|term\s*\d+|mid\s*\d+|final)\s*[\)\]]$/i;

    for (const sIdx of subjectIndices) {
      const rawHeader = (headers[sIdx] ?? "").trim();
      const val = (row[sIdx] ?? "").trim();
      if (!rawHeader) continue;

      let attempt = "";
      let rest = "";
      const m1 = rawHeader.match(attemptPattern);
      const m2 = rawHeader.match(suffixAttemptPattern);
      if (m1?.[1] && m1?.[2]) {
        attempt = m1[1].replace(/\s+/g, " ").toUpperCase();
        rest = m1[2].trim();
      } else if (m2?.[1] && m2?.[2]) {
        attempt = m2[2].replace(/\s+/g, " ").toUpperCase();
        rest = m2[1].trim();
      } else {
        continue;
      }

      const isMaxCol = /\b(max|max\s*marks|out\s*of)\b/i.test(rest);
      const subjectClean = rest
        .replace(/[\(\[]?\s*(max\s*marks|max|out\s*of)\s*[\)\]]?/gi, "")
        .replace(/[-:|]\s*$/, "")
        .trim();
      if (!subjectClean) continue;

      if (!attemptOrder.includes(attempt)) attemptOrder.push(attempt);
      const subKey = subjectClean.toLowerCase();
      if (!paperMap.has(subKey)) {
        paperOrder.push(subKey);
        paperMap.set(subKey, {
          paper: `PAPER ${paperOrder.length}`,
          subject: subjectClean,
          cells: {},
        });
      }
      const pRow = paperMap.get(subKey)!;
      const existing = pRow.cells[attempt] ?? { secured: "—" };
      if (isMaxCol) {
        existing.max = val || "—";
      } else {
        existing.secured = val || "—";
      }
      pRow.cells[attempt] = existing;
    }

    const matrixRows =
      attemptOrder.length > 0
        ? paperOrder.map((k) => paperMap.get(k)!)
        : undefined;

    const attemptTotals: Record<string, { maxTotal: string; securedTotal: string }> | undefined =
      matrixRows && attemptOrder.length > 0
        ? Object.fromEntries(
            attemptOrder.map((att) => {
              let maxSum = 0;
              let hasMax = false;
              let secSum = 0;
              let hasSec = false;
              for (const mr of matrixRows) {
                const cell = mr.cells[att];
                if (!cell) continue;
                const mv = Number(cell.max);
                const sv = Number(cell.secured);
                if (cell.max && Number.isFinite(mv)) {
                  maxSum += mv;
                  hasMax = true;
                }
                if (cell.secured && Number.isFinite(sv)) {
                  secSum += sv;
                  hasSec = true;
                }
              }
              return [
                att,
                {
                  maxTotal: hasMax ? String(maxSum) : "—",
                  securedTotal: hasSec ? String(secSum) : "—",
                },
              ];
            })
          )
        : undefined;

    // Calculate numeric total if not explicitly supplied
    let total = totalIdx >= 0 ? (row[totalIdx] ?? "").trim() : "";
    if (!total && subjects.length > 0) {
      const nums = subjects.map((s) => Number(s.scored)).filter((n) => Number.isFinite(n));
      if (nums.length > 0) total = String(nums.reduce((a, b) => a + b, 0));
    }

    const maxTotal = maxTotalIdx >= 0 ? (row[maxTotalIdx] ?? "").trim() : undefined;
    let percentage = pctIdx >= 0 ? (row[pctIdx] ?? "").trim() : "";
    if (!percentage && total && maxTotal) {
      const t = Number(total);
      const m = Number(maxTotal);
      if (Number.isFinite(t) && Number.isFinite(m) && m > 0) {
        percentage = `${((t / m) * 100).toFixed(1)}%`;
      }
    } else if (percentage && !percentage.endsWith("%") && Number.isFinite(Number(percentage))) {
      percentage = `${percentage}%`;
    }

    const marks: StudentMarksData = {
      subjects,
      total: total || "—",
      maxTotal: maxTotal || undefined,
      percentage: percentage || undefined,
      grade: gradeIdx >= 0 ? (row[gradeIdx] ?? "").trim() || undefined : undefined,
      rank: rankIdx >= 0 ? (row[rankIdx] ?? "").trim() || undefined : undefined,
      resultStatus: resultIdx >= 0 ? (row[resultIdx] ?? "").trim() || undefined : undefined,
      remarks: remarksIdx >= 0 ? (row[remarksIdx] ?? "").trim() || undefined : undefined,
      importedName: importedName || undefined,
      importedPhone: importedPhone || undefined,
      sourceRow,
      attemptLabels: attemptOrder.length > 0 ? attemptOrder : undefined,
      matrixRows,
      attemptTotals,
    };

    let status: MarksMatchStatus = "VERIFIED";
    let note: string | null = null;

    if ((htCounts.get(htKey) ?? 0) > 1) {
      status = "DUPLICATE_ROW";
      note = `Hall Ticket No ${htRaw} appears multiple times in the marks file. Resolve duplicates before sending.`;
    } else if (importedName && !namesCompatible(reg.fullName, importedName)) {
      status = "MISMATCH_NAME";
      note = `Registered name "${reg.fullName}" does not match marks sheet name "${importedName}".`;
    } else if (importedPhone) {
      const impLast10 = last10Digits(importedPhone);
      const stuLast10 = last10Digits(reg.studentPhoneE164);
      const parLast10 = last10Digits(reg.parentPhoneE164);
      if (impLast10.length === 10 && impLast10 !== stuLast10 && impLast10 !== parLast10) {
        status = "MISMATCH_PHONE";
        note = `Marks phone (${impLast10}) does not match registered student or parent phone.`;
      }
    }

    matched.push({
      registrationId: reg.id,
      hallTicketNo: reg.hallTicketNo || htRaw,
      registeredName: reg.fullName,
      marks,
      status,
      note,
    });
  });

  return {
    matched,
    unmatched,
    headers,
    detectedSubjectColumns: subjectIndices.map((idx) => headers[idx] ?? ""),
  };
}

export interface ReportRenderData {
  examId: string;
  examTitle: string;
  campus: string;
  examDate?: Date | string | null;
  hallTicketNo: string;
  studentName: string;
  classOrCategory?: string | null;
  schoolOrCollege?: string | null;
  centre?: string | null;
  helpline?: string | null;
  institutionName?: string;
  institutionAddress?: string;
  marks: StudentMarksData;
}

function loadLocalDefaultLogoBytes(): Buffer | null {
  try {
    const logoPath = path.join(process.cwd(), "public", "images", "trisha-logo.png");
    if (fs.existsSync(logoPath)) return fs.readFileSync(logoPath);
  } catch {
    // Graceful fallback
  }
  return null;
}

function addQrLinkAnnotation(
  pdfDoc: PDFDocument,
  page: PDFPage,
  rect: { x: number; y: number; width: number; height: number },
  url: string
) {
  const linkAnnot = pdfDoc.context.obj({
    Type: "Annot",
    Subtype: "Link",
    Rect: [rect.x, rect.y, rect.x + rect.width, rect.y + rect.height],
    Border: [0, 0, 0],
    A: { Type: "Action", S: "URI", URI: PDFString.of(url) },
  });
  const linkRef = pdfDoc.context.register(linkAnnot);
  const existing = page.node.get(PDFName.of("Annots"));
  if (existing && "push" in existing && typeof existing.push === "function") {
    existing.push(linkRef);
  } else {
    page.node.set(PDFName.of("Annots"), pdfDoc.context.obj([linkRef]));
  }
}

function hexToRgb(hex: string) {
  const clean = hex.replace("#", "").trim();
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return rgb(0.043, 0.122, 0.227);
  return rgb(
    parseInt(full.slice(0, 2), 16) / 255,
    parseInt(full.slice(2, 4), 16) / 255,
    parseInt(full.slice(4, 6), 16) / 255
  );
}

function fitText(text: string, font: PDFFont, preferredSize: number, maxWidth: number): number {
  let size = preferredSize;
  while (size > 7 && font.widthOfTextAtSize(text, size) > maxWidth) {
    size -= 0.5;
  }
  return size;
}

function buildReportMergeMap(data: ReportRenderData): Record<string, string> {
  const subjSummary = data.marks.subjects
    .map((s) => `${s.name}: ${s.scored}${s.max ? `/${s.max}` : ""}`)
    .join("  |  ");

  return {
    student_name: data.studentName,
    hall_ticket_no: data.hallTicketNo,
    class: data.classOrCategory || "",
    school: data.schoolOrCollege || "",
    centre: data.centre || data.campus || "",
    total_marks: data.marks.maxTotal
      ? `${data.marks.total} / ${data.marks.maxTotal}`
      : data.marks.total,
    max_marks: data.marks.maxTotal || "",
    percentage: data.marks.percentage || "",
    grade: data.marks.grade || "",
    rank: data.marks.rank || "",
    result_status: data.marks.resultStatus || "",
    remarks: data.marks.remarks || "",
    subjects_summary: subjSummary,
    exam_title: data.examTitle,
    exam_date: formatIST(data.examDate),
  };
}

async function fetchAssetBytes(assetUrl: string): Promise<{ bytes: Uint8Array; contentType: string }> {
  if (assetUrl.startsWith("data:")) {
    const match = assetUrl.match(/^data:([^;]+);base64,(.+)$/);
    if (!match?.[1] || !match[2]) throw new Error("Invalid data URI template asset.");
    return { contentType: match[1].toLowerCase(), bytes: new Uint8Array(Buffer.from(match[2], "base64")) };
  }
  const res = await fetch(assetUrl, { cache: "no-store" });
  if (!res.ok) throw new Error(`Failed to fetch report template asset (HTTP ${res.status}).`);
  return {
    contentType: (res.headers.get("content-type") || "").toLowerCase(),
    bytes: new Uint8Array(await res.arrayBuffer()),
  };
}

/**
 * Generates a personalized Final Marks Report PDF (supports custom uploaded PDF/PNG template
 * overlay OR built-in Trisha Group of Institutions A4 Progress / Marks Report Card).
 */
export async function generateMarksReportPdf(params: {
  data: ReportRenderData;
  templateAssetUrl?: string | null;
  fields?: TemplateFieldConfig[] | null;
  includeQrCode?: boolean;
}): Promise<Buffer> {
  const includeQr = params.includeQrCode !== false;
  const verifyUrl = includeQr
    ? buildVerifyUrl(params.data.examId, params.data.hallTicketNo)
    : null;
  const qrBuffer = verifyUrl ? await generateQrPngBuffer(verifyUrl) : null;

  if (params.templateAssetUrl) {
    const { bytes, contentType } = await fetchAssetBytes(params.templateAssetUrl);
    const isPdf = contentType.includes("pdf") || params.templateAssetUrl.toLowerCase().endsWith(".pdf");
    const pdfDoc = isPdf ? await PDFDocument.load(bytes) : await PDFDocument.create();
    let page: PDFPage;

    if (isPdf) {
      page = pdfDoc.getPage(0);
    } else {
      const isPng = contentType.includes("png") || params.templateAssetUrl.toLowerCase().endsWith(".png");
      const bgImg = isPng ? await pdfDoc.embedPng(bytes) : await pdfDoc.embedJpg(bytes);
      const h = bgImg.width > 0 ? A4_WIDTH_PT * (bgImg.height / bgImg.width) : A4_HEIGHT_PT;
      page = pdfDoc.addPage([A4_WIDTH_PT, h]);
      page.drawImage(bgImg, { x: 0, y: 0, width: page.getWidth(), height: page.getHeight() });
    }

    const pageW = page.getWidth();
    const pageH = page.getHeight();
    const fontReg = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const qrImg = qrBuffer ? await pdfDoc.embedPng(qrBuffer) : null;
    const values = buildReportMergeMap(params.data);
    const fields =
      params.fields && params.fields.length > 0 ? params.fields : DEFAULT_REPORT_FIELDS;

    for (const f of fields) {
      if (f.key === "qr_code") {
        if (!includeQr || !qrImg) continue;
        const sizePt = ((f.sizePct ?? 14) / 100) * pageW;
        const x = (f.xPct / 100) * pageW;
        const y = pageH - (f.yPct / 100) * pageH - sizePt;
        page.drawRectangle({ x: x - 3, y: y - 3, width: sizePt + 6, height: sizePt + 6, color: rgb(1, 1, 1) });
        page.drawImage(qrImg, { x, y, width: sizePt, height: sizePt });
        if (verifyUrl) addQrLinkAnnotation(pdfDoc, page, { x, y, width: sizePt, height: sizePt }, verifyUrl);
        continue;
      }

      const txt = values[f.key] ?? "";
      if (!txt) continue;
      const font = f.fontWeight === "bold" ? fontBold : fontReg;
      const maxW = ((f.maxWidthPct ?? 55) / 100) * pageW;
      const size = fitText(txt, font, Math.max(6, Math.min(48, f.fontSize || 12)), maxW);
      const tw = font.widthOfTextAtSize(txt, size);
      let x = (f.xPct / 100) * pageW;
      if (f.align === "center") x -= tw / 2;
      else if (f.align === "right") x -= tw;
      const y = pageH - (f.yPct / 100) * pageH - size;
      page.drawText(txt, { x, y, size, font, color: hexToRgb(f.color || "#0B1F3A") });
    }

    return Buffer.from(await pdfDoc.save());
  }

  // Built-in Trisha A4 Final Marks Report Card
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([A4_WIDTH_PT, A4_HEIGHT_PT]);
  const w = page.getWidth();
  const h = page.getHeight();
  const margin = 36;
  const cardX = margin;
  const cardW = w - margin * 2;
  const cardTop = h - margin;

  const navy = rgb(0.043, 0.122, 0.227);
  const gold = rgb(0.851, 0.51, 0.094);
  const goldSoft = rgb(1, 0.973, 0.922);
  const slate = rgb(0.278, 0.333, 0.412);
  const border = rgb(0.82, 0.84, 0.87);
  const green = rgb(0.082, 0.502, 0.239);

  const regular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const serifBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const monoBold = await pdfDoc.embedFont(StandardFonts.CourierBold);
  const qrImg = qrBuffer ? await pdfDoc.embedPng(qrBuffer) : null;

  // Outer frame
  page.drawRectangle({
    x: cardX,
    y: margin,
    width: cardW,
    height: h - margin * 2,
    borderColor: navy,
    borderWidth: 2,
    color: rgb(1, 1, 1),
  });

  // Header
  const headerH = 98;
  page.drawRectangle({ x: cardX, y: cardTop - headerH, width: cardW, height: headerH, color: navy });
  page.drawRectangle({ x: cardX, y: cardTop - headerH - 5, width: cardW, height: 5, color: gold });

  const localLogo = loadLocalDefaultLogoBytes();
  let tx = cardX + 22;
  if (localLogo) {
    try {
      const emb = await pdfDoc.embedPng(localLogo);
      const pw = 122;
      const ph = 40;
      const px = cardX + 18;
      const py = cardTop - 69;
      page.drawRectangle({ x: px, y: py, width: pw, height: ph, color: rgb(1, 1, 1), borderColor: gold, borderWidth: 1 });
      const dw = 108;
      const dh = (emb.height / emb.width) * dw;
      page.drawImage(emb, { x: px + (pw - dw) / 2, y: py + (ph - dh) / 2, width: dw, height: dh });
      tx = px + pw + 14;
    } catch {
      // Skip logo cleanly
    }
  }

  page.drawText((params.data.institutionName || DEFAULT_INSTITUTION.name).toUpperCase(), {
    x: tx,
    y: cardTop - 30,
    size: 8,
    font: bold,
    color: rgb(0.996, 0.953, 0.78),
  });
  const titleSize = fitText(params.data.examTitle, serifBold, 17, cardX + cardW - tx - 140);
  page.drawText(params.data.examTitle, { x: tx, y: cardTop - 52, size: titleSize, font: serifBold, color: rgb(1, 1, 1) });
  page.drawText("FINAL MARKS REPORT / SCORECARD", { x: tx, y: cardTop - 72, size: 10, font: bold, color: gold });

  page.drawRectangle({ x: cardX + cardW - 134, y: cardTop - 54, width: 112, height: 26, color: gold });
  page.drawText("SCORE CARD", { x: cardX + cardW - 112, y: cardTop - 45, size: 9.5, font: bold, color: rgb(1, 1, 1) });

  // Student Info + QR
  const topY = cardTop - headerH - 26;
  page.drawRectangle({
    x: cardX + 22,
    y: topY - 82,
    width: qrImg ? cardW - 154 : cardW - 44,
    height: 82,
    color: goldSoft,
    borderColor: gold,
    borderWidth: 1,
  });
  page.drawText("HALL TICKET NO.", { x: cardX + 34, y: topY - 18, size: 7.5, font: bold, color: rgb(0.6, 0.35, 0.05) });
  page.drawText(params.data.hallTicketNo, { x: cardX + 34, y: topY - 36, size: 15, font: monoBold, color: navy });
  page.drawText(params.data.studentName, { x: cardX + 34, y: topY - 58, size: 14, font: bold, color: navy });
  page.drawText(
    [params.data.classOrCategory, params.data.schoolOrCollege].filter(Boolean).join("  •  ") || params.data.campus,
    { x: cardX + 34, y: topY - 73, size: 9, font: regular, color: slate }
  );

  if (qrImg) {
    const qs = 76;
    const qx = cardX + cardW - 22 - (qs + 10);
    const qy = topY - 82;
    page.drawRectangle({ x: qx, y: qy, width: qs + 10, height: qs + 10, borderColor: border, borderWidth: 1, color: rgb(1, 1, 1) });
    page.drawImage(qrImg, { x: qx + 5, y: qy + 5, width: qs, height: qs });
    if (verifyUrl) addQrLinkAnnotation(pdfDoc, page, { x: qx + 5, y: qy + 5, width: qs, height: qs }, verifyUrl);
  }

  // Subject-wise Marks Table (Multi-Attempt Mock Matrix OR Standard Single-Attempt Table)
  let y = topY - 108;
  const tblX = cardX + 22;
  const tblW = cardW - 44;

  const hasMatrix =
    Array.isArray(params.data.marks.attemptLabels) &&
    params.data.marks.attemptLabels.length > 0 &&
    Array.isArray(params.data.marks.matrixRows) &&
    params.data.marks.matrixRows.length > 0;

  if (hasMatrix) {
    const attempts = params.data.marks.attemptLabels!;
    const mRows = params.data.marks.matrixRows!;
    const goldBanner = rgb(0.988, 0.78, 0.016); // warm Trisha gold
    const peach = rgb(0.949, 0.616, 0.369); // crisp peach header like sample report
    const darkRed = rgb(0.725, 0.11, 0.11);
    const black = rgb(0.05, 0.05, 0.05);

    const paperColW = 58;
    const subjColW = attempts.length <= 2 ? 150 : 120;
    const attGroupW = (tblW - paperColW - subjColW) / attempts.length;
    const subColW = attGroupW / 2;

    // Row 1: Yellow NAME banner
    const nameH = 26;
    page.drawRectangle({
      x: tblX,
      y: y - nameH,
      width: tblW,
      height: nameH,
      color: goldBanner,
      borderColor: black,
      borderWidth: 1.2,
    });
    page.drawText(`NAME : ${params.data.studentName}`, {
      x: tblX + 10,
      y: y - 17,
      size: 10.5,
      font: serifBold,
      color: black,
    });
    const htLabel = `HT NO : ${params.data.hallTicketNo}`;
    const htW = monoBold.widthOfTextAtSize(htLabel, 8.5);
    page.drawText(htLabel, {
      x: tblX + tblW - htW - 10,
      y: y - 17,
      size: 8.5,
      font: monoBold,
      color: navy,
    });
    y -= nameH;

    // Row 2: Peach Title Row
    const titleH = 24;
    const reportHeading = `${attempts.join(" & ")} EXAM REPORT`;
    page.drawRectangle({
      x: tblX,
      y: y - titleH,
      width: tblW,
      height: titleH,
      color: peach,
      borderColor: black,
      borderWidth: 1.1,
    });
    const rhSize = fitText(reportHeading, serifBold, 11, tblW - 20);
    const rhW = serifBold.widthOfTextAtSize(reportHeading, rhSize);
    page.drawText(reportHeading, {
      x: tblX + (tblW - rhW) / 2,
      y: y - 16,
      size: rhSize,
      font: serifBold,
      color: black,
    });
    y -= titleH;

    // Row 3 & 4: Grouped Headers (PAPER | SUBJECT | [ATTEMPT -> MAX MARKS | MARKS SECURED])
    const hdrTopH = 22;
    const hdrSubH = 26;
    const fullHdrH = hdrTopH + hdrSubH;

    page.drawRectangle({ x: tblX, y: y - fullHdrH, width: paperColW, height: fullHdrH, color: peach, borderColor: black, borderWidth: 1 });
    page.drawText("PAPER", { x: tblX + (paperColW - serifBold.widthOfTextAtSize("PAPER", 9)) / 2, y: y - fullHdrH / 2 - 3, size: 9, font: serifBold, color: black });

    page.drawRectangle({ x: tblX + paperColW, y: y - fullHdrH, width: subjColW, height: fullHdrH, color: peach, borderColor: black, borderWidth: 1 });
    page.drawText("SUBJECT", { x: tblX + paperColW + 10, y: y - fullHdrH / 2 - 3, size: 9, font: serifBold, color: black });

    attempts.forEach((att, aIdx) => {
      const ax = tblX + paperColW + subjColW + aIdx * attGroupW;
      page.drawRectangle({ x: ax, y: y - hdrTopH, width: attGroupW, height: hdrTopH, color: peach, borderColor: black, borderWidth: 1 });
      const aw = serifBold.widthOfTextAtSize(att, 9.5);
      page.drawText(att, { x: ax + (attGroupW - aw) / 2, y: y - 14.5, size: 9.5, font: serifBold, color: black });

      page.drawRectangle({ x: ax, y: y - fullHdrH, width: subColW, height: hdrSubH, color: peach, borderColor: black, borderWidth: 1 });
      page.drawText("MAX", { x: ax + (subColW - serifBold.widthOfTextAtSize("MAX", 8)) / 2, y: y - hdrTopH - 10.5, size: 8, font: serifBold, color: black });
      page.drawText("MARKS", { x: ax + (subColW - serifBold.widthOfTextAtSize("MARKS", 8)) / 2, y: y - hdrTopH - 20.5, size: 8, font: serifBold, color: black });

      page.drawRectangle({ x: ax + subColW, y: y - fullHdrH, width: subColW, height: hdrSubH, color: peach, borderColor: black, borderWidth: 1 });
      page.drawText("MARKS", { x: ax + subColW + (subColW - serifBold.widthOfTextAtSize("MARKS", 8)) / 2, y: y - hdrTopH - 10.5, size: 8, font: serifBold, color: black });
      page.drawText("SECURED", { x: ax + subColW + (subColW - serifBold.widthOfTextAtSize("SECURED", 7.8)) / 2, y: y - hdrTopH - 20.5, size: 7.8, font: serifBold, color: black });
    });
    y -= fullHdrH;

    // Body rows
    const dataRowH = 26;
    mRows.slice(0, 12).forEach((mr) => {
      page.drawRectangle({ x: tblX, y: y - dataRowH, width: paperColW, height: dataRowH, color: rgb(1, 1, 1), borderColor: black, borderWidth: 0.9 });
      const pTxt = mr.paper;
      page.drawText(pTxt, { x: tblX + (paperColW - regular.widthOfTextAtSize(pTxt, 8.8)) / 2, y: y - 16.5, size: 8.8, font: regular, color: black });

      page.drawRectangle({ x: tblX + paperColW, y: y - dataRowH, width: subjColW, height: dataRowH, color: rgb(1, 1, 1), borderColor: black, borderWidth: 0.9 });
      const sSize = fitText(mr.subject, regular, 9.2, subjColW - 14);
      page.drawText(mr.subject, { x: tblX + paperColW + 8, y: y - 16.5, size: sSize, font: regular, color: black });

      attempts.forEach((att, aIdx) => {
        const ax = tblX + paperColW + subjColW + aIdx * attGroupW;
        const cell = mr.cells[att] ?? { max: "—", secured: "—" };
        const maxStr = cell.max || "—";
        const secStr = cell.secured || "—";
        const isAbsent = /^(absent|ab)$/i.test(secStr.trim());

        page.drawRectangle({ x: ax, y: y - dataRowH, width: subColW, height: dataRowH, color: rgb(1, 1, 1), borderColor: black, borderWidth: 0.9 });
        const mSz = fitText(maxStr, regular, 9.2, subColW - 8);
        page.drawText(maxStr, { x: ax + (subColW - regular.widthOfTextAtSize(maxStr, mSz)) / 2, y: y - 16.5, size: mSz, font: regular, color: black });

        page.drawRectangle({ x: ax + subColW, y: y - dataRowH, width: subColW, height: dataRowH, color: rgb(1, 1, 1), borderColor: black, borderWidth: 0.9 });
        const secFont = isAbsent ? serifBold : regular;
        const secSz = fitText(secStr, secFont, 9.2, subColW - 8);
        page.drawText(secStr, {
          x: ax + subColW + (subColW - secFont.widthOfTextAtSize(secStr, secSz)) / 2,
          y: y - 16.5,
          size: secSz,
          font: secFont,
          color: isAbsent ? darkRed : black,
        });
      });

      y -= dataRowH;
    });

    // GRAND TOTAL row
    const totalRowH = 28;
    page.drawRectangle({ x: tblX, y: y - totalRowH, width: paperColW + subjColW, height: totalRowH, color: rgb(1, 1, 1), borderColor: black, borderWidth: 1.2 });
    const gtTxt = "GRAND TOTAL";
    page.drawText(gtTxt, {
      x: tblX + (paperColW + subjColW - serifBold.widthOfTextAtSize(gtTxt, 10)) / 2,
      y: y - 18,
      size: 10,
      font: serifBold,
      color: black,
    });

    attempts.forEach((att, aIdx) => {
      const ax = tblX + paperColW + subjColW + aIdx * attGroupW;
      const tot = params.data.marks.attemptTotals?.[att] ?? { maxTotal: "—", securedTotal: "—" };
      page.drawRectangle({ x: ax, y: y - totalRowH, width: subColW, height: totalRowH, color: rgb(1, 1, 1), borderColor: black, borderWidth: 1.2 });
      page.drawText(tot.maxTotal, {
        x: ax + (subColW - serifBold.widthOfTextAtSize(tot.maxTotal, 10.5)) / 2,
        y: y - 18,
        size: 10.5,
        font: serifBold,
        color: black,
      });

      page.drawRectangle({ x: ax + subColW, y: y - totalRowH, width: subColW, height: totalRowH, color: rgb(1, 1, 1), borderColor: black, borderWidth: 1.2 });
      page.drawText(tot.securedTotal, {
        x: ax + subColW + (subColW - serifBold.widthOfTextAtSize(tot.securedTotal, 10.5)) / 2,
        y: y - 18,
        size: 10.5,
        font: serifBold,
        color: black,
      });
    });

    y -= totalRowH;
  } else {
    page.drawText("SUBJECT-WISE PERFORMANCE", { x: cardX + 22, y: y + 6, size: 9, font: bold, color: navy });
    const rowH = 28;
    page.drawRectangle({ x: tblX, y: y - rowH, width: tblW, height: rowH, color: navy });
    page.drawText("SUBJECT / SECTION", { x: tblX + 12, y: y - 18, size: 9, font: bold, color: rgb(1, 1, 1) });
    page.drawText("MARKS OBTAINED", { x: tblX + tblW - 135, y: y - 18, size: 9, font: bold, color: rgb(1, 1, 1) });
    y -= rowH;

    const subjects =
      params.data.marks.subjects.length > 0
        ? params.data.marks.subjects
        : [{ name: "Overall Score", scored: params.data.marks.total, max: params.data.marks.maxTotal }];

    subjects.slice(0, 12).forEach((s, idx) => {
      page.drawRectangle({
        x: tblX,
        y: y - rowH,
        width: tblW,
        height: rowH,
        color: idx % 2 === 0 ? rgb(1, 1, 1) : rgb(0.98, 0.973, 0.961),
        borderColor: border,
        borderWidth: 0.7,
      });
      page.drawText(s.name, { x: tblX + 12, y: y - 18, size: 10, font: regular, color: navy });
      const scoreTxt = s.max ? `${s.scored} / ${s.max}` : s.scored;
      const isAbsent = /^(absent|ab)$/i.test(s.scored.trim());
      page.drawText(scoreTxt, {
        x: tblX + tblW - 120,
        y: y - 18,
        size: 10.5,
        font: bold,
        color: isAbsent ? rgb(0.725, 0.11, 0.11) : navy,
      });
      y -= rowH;
    });
  }

  // Summary Strip
  y -= 18;
  const kpis: Array<[string, string, typeof navy]> = [
    ["TOTAL MARKS", params.data.marks.maxTotal ? `${params.data.marks.total} / ${params.data.marks.maxTotal}` : params.data.marks.total, navy],
    ["PERCENTAGE", params.data.marks.percentage || "—", green],
    ["GRADE", params.data.marks.grade || "—", gold],
    ["RANK / RESULT", [params.data.marks.rank ? `#${params.data.marks.rank}` : "", params.data.marks.resultStatus || ""].filter(Boolean).join(" ") || "—", navy],
  ];
  const kw = (tblW - 24) / 4;
  kpis.forEach(([label, val, col], idx) => {
    const kx = tblX + idx * (kw + 8);
    page.drawRectangle({ x: kx, y: y - 58, width: kw, height: 58, color: goldSoft, borderColor: gold, borderWidth: 1 });
    page.drawText(label, { x: kx + 10, y: y - 18, size: 7, font: bold, color: slate });
    const vs = fitText(val, bold, 13, kw - 18);
    page.drawText(val, { x: kx + 10, y: y - 42, size: vs, font: bold, color: col });
  });

  if (params.data.marks.remarks) {
    y -= 86;
    page.drawText(`Remarks: ${params.data.marks.remarks}`, {
      x: tblX,
      y,
      size: 10,
      font: regular,
      color: slate,
    });
  }

  // Footer
  page.drawLine({ start: { x: cardX + 28, y: margin + 88 }, end: { x: cardX + 190, y: margin + 88 }, thickness: 1, color: navy });
  page.drawText("Controller of Examinations", { x: cardX + 46, y: margin + 72, size: 9, font: bold, color: navy });
  page.drawLine({ start: { x: cardX + cardW - 190, y: margin + 88 }, end: { x: cardX + cardW - 28, y: margin + 88 }, thickness: 1, color: navy });
  page.drawText("Principal / Authorised Signatory", { x: cardX + cardW - 182, y: margin + 72, size: 9, font: bold, color: navy });

  page.drawRectangle({ x: cardX, y: margin, width: cardW, height: 48, color: goldSoft, borderColor: gold, borderWidth: 0.8 });
  page.drawText(
    `${params.data.institutionAddress || DEFAULT_INSTITUTION.address}  |  Helpline: ${params.data.helpline || DEFAULT_INSTITUTION.helplinePhones}`,
    { x: cardX + 22, y: margin + 28, size: 7.5, font: regular, color: slate }
  );
  page.drawText(DEFAULT_INSTITUTION.tagline, {
    x: cardX + 22,
    y: margin + 12,
    size: 8,
    font: bold,
    color: rgb(0.6, 0.35, 0.05),
  });

  return Buffer.from(await pdfDoc.save());
}

export async function renderMarksReportMedia(params: {
  data: ReportRenderData;
  outputFormat: "PDF" | "IMAGE";
  templateAssetUrl?: string | null;
  fields?: TemplateFieldConfig[] | null;
  includeQrCode?: boolean;
}): Promise<{ buffer: Buffer; contentType: string; extension: "pdf" | "png" }> {
  if (params.outputFormat === "IMAGE" && params.templateAssetUrl && !params.templateAssetUrl.toLowerCase().includes(".pdf")) {
    const includeQr = params.includeQrCode !== false;
    const qrBuffer = includeQr
      ? await generateQrPngBuffer(buildVerifyUrl(params.data.examId, params.data.hallTicketNo))
      : null;
    const { bytes } = await fetchAssetBytes(params.templateAssetUrl);
    const meta = await sharp(Buffer.from(bytes)).metadata();
    const targetW = A4_PNG_WIDTH;
    const targetH = meta.width && meta.height ? Math.round(targetW * (meta.height / meta.width)) : A4_PNG_HEIGHT;
    const bg = await sharp(Buffer.from(bytes)).resize(targetW, targetH, { fit: "fill" }).png().toBuffer();
    const values = buildReportMergeMap(params.data);
    const fields = params.fields && params.fields.length > 0 ? params.fields : DEFAULT_REPORT_FIELDS;
    const scale = targetW / A4_WIDTH_PT;
    const textEls: string[] = [];
    const composites: OverlayOptions[] = [];

    for (const f of fields) {
      if (f.key === "qr_code") {
        if (!qrBuffer) continue;
        const sizePx = Math.round(((f.sizePct ?? 14) / 100) * targetW);
        const qrResized = await sharp(qrBuffer).resize(sizePx, sizePx).png().toBuffer();
        composites.push({ input: qrResized, left: Math.round((f.xPct / 100) * targetW), top: Math.round((f.yPct / 100) * targetH) });
        continue;
      }
      const txt = values[f.key] ?? "";
      if (!txt) continue;
      const fontPx = Math.round((f.fontSize || 12) * scale);
      const xPx = Math.round((f.xPct / 100) * targetW);
      const yPx = Math.round((f.yPct / 100) * targetH) + fontPx;
      const esc = txt.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      textEls.push(`<text x="${xPx}" y="${yPx}" font-family="Arial, sans-serif" font-size="${fontPx}" font-weight="${f.fontWeight === "bold" ? "700" : "400"}" fill="${f.color || "#0B1F3A"}">${esc}</text>`);
    }
    if (textEls.length > 0) {
      composites.unshift({ input: Buffer.from(`<svg width="${targetW}" height="${targetH}" xmlns="http://www.w3.org/2000/svg">${textEls.join("")}</svg>`), left: 0, top: 0 });
    }
    const pngBuf = await sharp(bg).composite(composites).png().toBuffer();
    return { buffer: pngBuf, contentType: "image/png", extension: "png" };
  }

  const pdfBuffer = await generateMarksReportPdf({
    data: params.data,
    templateAssetUrl: params.templateAssetUrl,
    fields: params.fields,
    includeQrCode: params.includeQrCode,
  });
  return { buffer: pdfBuffer, contentType: "application/pdf", extension: "pdf" };
}
