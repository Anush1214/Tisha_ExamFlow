import fs from "fs";
import path from "path";
import QRCode from "qrcode";
import Handlebars from "handlebars";
import sharp, { type OverlayOptions } from "sharp";
import {
  PDFDocument,
  PDFName,
  PDFString,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFPage,
} from "pdf-lib";
import { buildVerifyUrl } from "@/lib/crypto";
import { DEFAULT_INSTITUTION } from "@/lib/constants";
import { formatIST } from "@/lib/utils";
import {
  DEFAULT_HTML_TEMPLATE,
  DEFAULT_TEMPLATE_FIELDS,
  PLACEHOLDER_FIELDS,
  type TemplateFieldConfig,
} from "@/lib/template-defaults";

export { DEFAULT_HTML_TEMPLATE, DEFAULT_TEMPLATE_FIELDS, PLACEHOLDER_FIELDS };
export type { TemplateFieldConfig };

export interface HallTicketRenderData {
  examId: string;
  examTitle: string;
  campus: string;
  hallTicketNo: string;
  studentName: string;
  email?: string | null;
  studentPhone?: string | null;
  parentPhone?: string | null;
  centre?: string | null;
  venue?: string | null;
  classOrCategory?: string | null;
  schoolOrCollege?: string | null;
  examDate?: Date | string | null;
  reportingTime?: string | null;
  helpline?: string | null;
  district?: string | null;
  custom_1?: string | null;
  custom_2?: string | null;
  institutionName?: string;
  institutionAddress?: string;
  institutionLogoUrl?: string | null;
}

export const A4_WIDTH_PT = 595.28;
export const A4_HEIGHT_PT = 841.89;
export const A4_PNG_WIDTH = 1240; // ~150 DPI crisp A4
export const A4_PNG_HEIGHT = 1754;

export async function generateQrPngBuffer(verifyUrl: string): Promise<Buffer> {
  return QRCode.toBuffer(verifyUrl, {
    type: "png",
    width: 480,
    margin: 2,
    errorCorrectionLevel: "M",
    color: {
      dark: "#000000",
      light: "#FFFFFF",
    },
  });
}

export async function generateQrDataUri(verifyUrl: string): Promise<string> {
  return QRCode.toDataURL(verifyUrl, {
    width: 480,
    margin: 2,
    errorCorrectionLevel: "M",
    color: {
      dark: "#000000",
      light: "#FFFFFF",
    },
  });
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
    A: {
      Type: "Action",
      S: "URI",
      URI: PDFString.of(url),
    },
  });
  const linkRef = pdfDoc.context.register(linkAnnot);
  const existing = page.node.get(PDFName.of("Annots"));
  if (existing && "push" in existing && typeof existing.push === "function") {
    existing.push(linkRef);
  } else {
    page.node.set(PDFName.of("Annots"), pdfDoc.context.obj([linkRef]));
  }
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function buildMergeMap(data: HallTicketRenderData): Record<string, string> {
  return {
    hall_ticket_no: data.hallTicketNo,
    student_name: data.studentName,
    centre: data.centre || data.campus || "",
    venue: data.venue || data.campus || "",
    class: data.classOrCategory || "",
    school: data.schoolOrCollege || "",
    exam_date: formatIST(data.examDate, {
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),
    reporting_time: data.reportingTime || "09:00 AM",
    exam_title: data.examTitle,
    campus: data.campus,
    email: data.email || "",
    student_phone: data.studentPhone || "",
    parent_phone: data.parentPhone || "",
    helpline: data.helpline || DEFAULT_INSTITUTION.helplinePhones,
    district: data.district || data.custom_1 || "",
    custom_1: data.custom_1 || "",
    custom_2: data.custom_2 || "",
    institution_name: data.institutionName || DEFAULT_INSTITUTION.name,
    institution_address: data.institutionAddress || DEFAULT_INSTITUTION.address,
  };
}

function hexToRgb(hex: string) {
  const clean = hex.replace("#", "").trim();
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    return rgb(0.043, 0.122, 0.227);
  }
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  return rgb(r, g, b);
}

function wrapText(text: string, font: PDFFont, fontSize: number, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [""];
  const lines: string[] = [];
  let current = words[0] ?? "";

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i] ?? "";
    }
  }
  lines.push(current);
  return lines;
}

/**
 * Automatically chooses a font size so text fits comfortably inside `maxWidthPt`
 * (shrinks smoothly down to `minFontSize` before wrapping to at most `maxLines`).
 */
function autoFitFontAndLines(
  text: string,
  font: PDFFont,
  preferredSize: number,
  maxWidthPt: number,
  minFontSize = 7.5,
  maxLines = 2
): { fontSize: number; lines: string[] } {
  let size = Math.max(minFontSize, Math.min(48, preferredSize));

  // First try fitting on a single line cleanly by shrinking up to 25% if needed
  const singleLineMin = Math.max(minFontSize, size * 0.75);
  for (let test = size; test >= singleLineMin; test -= 0.5) {
    if (font.widthOfTextAtSize(text, test) <= maxWidthPt) {
      return { fontSize: test, lines: [text] };
    }
  }

  // Otherwise wrap across lines and shrink smoothly until it fits within maxLines
  while (size >= minFontSize) {
    const lines = wrapText(text, font, size, maxWidthPt);
    const widest = Math.max(...lines.map((l) => font.widthOfTextAtSize(l, size)));
    if (lines.length <= maxLines && widest <= maxWidthPt) {
      return { fontSize: size, lines };
    }
    size -= 0.5;
  }

  return {
    fontSize: minFontSize,
    lines: wrapText(text, font, minFontSize, maxWidthPt).slice(0, maxLines),
  };
}

function wrapTextByChars(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [""];
  const lines: string[] = [];
  let current = words[0] ?? "";
  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i] ?? "";
    }
  }
  lines.push(current);
  return lines;
}

async function fetchAssetBytes(assetUrl: string): Promise<{ bytes: Uint8Array; contentType: string }> {
  if (assetUrl.startsWith("data:")) {
    const match = assetUrl.match(/^data:([^;]+);base64,(.+)$/);
    if (!match?.[1] || !match[2]) {
      throw new Error("Invalid data URI template asset.");
    }
    return {
      contentType: match[1].toLowerCase(),
      bytes: new Uint8Array(Buffer.from(match[2], "base64")),
    };
  }

  const res = await fetch(assetUrl, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Failed to fetch template asset (HTTP ${res.status}).`);
  }
  const contentType = (res.headers.get("content-type") || "").toLowerCase();
  const ab = await res.arrayBuffer();
  return { bytes: new Uint8Array(ab), contentType };
}

/**
 * Mode A — Visual PDF/PNG Overlay via `pdf-lib` (serverless-safe).
 */
export async function generateOverlayHallTicketPdf(params: {
  data: HallTicketRenderData;
  templateAssetUrl?: string | null;
  fields?: TemplateFieldConfig[] | null;
  includeQrCode?: boolean;
}): Promise<Buffer> {
  const includeQr = params.includeQrCode !== false;
  const verifyUrl = includeQr
    ? buildVerifyUrl(params.data.examId, params.data.hallTicketNo)
    : null;
  const qrBuffer = verifyUrl ? await generateQrPngBuffer(verifyUrl) : null;
  const values = buildMergeMap(params.data);
  const fields =
    params.fields && params.fields.length > 0 ? params.fields : DEFAULT_TEMPLATE_FIELDS;

  let pdfDoc: PDFDocument;
  let page;

  if (params.templateAssetUrl) {
    const { bytes, contentType } = await fetchAssetBytes(params.templateAssetUrl);
    const isPdf =
      contentType.includes("pdf") || params.templateAssetUrl.toLowerCase().endsWith(".pdf");

    if (isPdf) {
      pdfDoc = await PDFDocument.load(bytes);
      page = pdfDoc.getPage(0);
    } else {
      pdfDoc = await PDFDocument.create();
      const isPng =
        contentType.includes("png") || params.templateAssetUrl.toLowerCase().endsWith(".png");
      const bgImage = isPng ? await pdfDoc.embedPng(bytes) : await pdfDoc.embedJpg(bytes);
      // Preserve uploaded image's exact aspect ratio (never stretches portrait/landscape images)
      const imgPageHeight =
        bgImage.width > 0 ? A4_WIDTH_PT * (bgImage.height / bgImage.width) : A4_HEIGHT_PT;
      page = pdfDoc.addPage([A4_WIDTH_PT, imgPageHeight]);
      page.drawImage(bgImage, {
        x: 0,
        y: 0,
        width: page.getWidth(),
        height: page.getHeight(),
      });
    }
  } else {
    return generateStructuredTrishaPdf(params.data, qrBuffer, verifyUrl);
  }

  const pageWidth = page.getWidth();
  const pageHeight = page.getHeight();
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const qrImage = qrBuffer ? await pdfDoc.embedPng(qrBuffer) : null;

  for (const field of fields) {
    if (field.key === "qr_code") {
      if (!includeQr || !qrImage) continue;
      const sizePt = ((field.sizePct ?? 18) / 100) * pageWidth;
      const x = (field.xPct / 100) * pageWidth;
      const yFromTop = (field.yPct / 100) * pageHeight;
      const y = pageHeight - yFromTop - sizePt;

      page.drawRectangle({
        x: Math.max(0, x - 3),
        y: Math.max(0, y - 3),
        width: sizePt + 6,
        height: sizePt + 6,
        color: rgb(1, 1, 1),
      });
      page.drawImage(qrImage, { x, y, width: sizePt, height: sizePt });
      if (verifyUrl) {
        addQrLinkAnnotation(pdfDoc, page, { x, y, width: sizePt, height: sizePt }, verifyUrl);
      }
      continue;
    }

    const rawText = values[field.key] ?? "";
    if (!rawText) continue;

    const font = field.fontWeight === "bold" ? fontBold : fontRegular;
    const preferredSize = Math.max(6, Math.min(48, field.fontSize || 12));
    const maxWidthPt = ((field.maxWidthPct ?? 55) / 100) * pageWidth;
    const { fontSize, lines } = autoFitFontAndLines(
      rawText,
      font,
      preferredSize,
      maxWidthPt
    );
    const color = hexToRgb(field.color || "#0B1F3A");
    const lineHeight = fontSize * 1.25;

    let currentY = pageHeight - (field.yPct / 100) * pageHeight - fontSize;

    for (const line of lines) {
      const textWidth = font.widthOfTextAtSize(line, fontSize);
      let x = (field.xPct / 100) * pageWidth;
      if (field.align === "center") x -= textWidth / 2;
      else if (field.align === "right") x -= textWidth;
      x = Math.max(8, Math.min(pageWidth - 8, x));

      page.drawText(line, { x, y: currentY, size: fontSize, font, color });
      currentY -= lineHeight;
    }
  }

  const out = await pdfDoc.save();
  return Buffer.from(out);
}

/**
 * Loads the official Trisha logo PNG from `public/images/trisha-logo.png` when available.
 */
function loadLocalDefaultLogoBytes(): Buffer | null {
  try {
    const logoPath = path.join(process.cwd(), "public", "images", "trisha-logo.png");
    if (fs.existsSync(logoPath)) {
      return fs.readFileSync(logoPath);
    }
  } catch {
    // Graceful fallback if logo file isn't readable
  }
  return null;
}

/**
 * Built-in Trisha Group of Institutions A4 Admit Card PDF (`pdf-lib`).
 */
async function generateStructuredTrishaPdf(
  data: HallTicketRenderData,
  qrBuffer: Buffer | null,
  verifyUrl: string | null = null
): Promise<Buffer> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([A4_WIDTH_PT, A4_HEIGHT_PT]);
  const w = page.getWidth();
  const h = page.getHeight();

  const navy = rgb(0.043, 0.122, 0.227);
  const gold = rgb(0.851, 0.51, 0.094);
  const goldSoft = rgb(1, 0.973, 0.922);
  const canvas = rgb(0.98, 0.973, 0.961);
  const slate = rgb(0.278, 0.333, 0.412);
  const border = rgb(0.82, 0.84, 0.87);

  const regular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const serifBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const monoBold = await pdfDoc.embedFont(StandardFonts.CourierBold);
  const qrImage = qrBuffer ? await pdfDoc.embedPng(qrBuffer) : null;

  const margin = 36;
  const cardX = margin;
  const cardW = w - margin * 2;
  const cardTop = h - margin;
  const cardH = h - margin * 2;

  page.drawRectangle({
    x: cardX,
    y: margin,
    width: cardW,
    height: cardH,
    borderColor: navy,
    borderWidth: 2,
    color: rgb(1, 1, 1),
  });

  const headerH = 104;
  page.drawRectangle({
    x: cardX,
    y: cardTop - headerH,
    width: cardW,
    height: headerH,
    color: navy,
  });
  page.drawRectangle({
    x: cardX,
    y: cardTop - headerH - 5,
    width: cardW,
    height: 5,
    color: gold,
  });

  const values = buildMergeMap(data);

  // Official Trisha Logo Badge (top-left inside Navy header)
  const localLogoBytes = loadLocalDefaultLogoBytes();
  let titleStartX = cardX + 24;
  if (localLogoBytes) {
    try {
      const embeddedLogo = await pdfDoc.embedPng(localLogoBytes);
      const pillW = 128;
      const pillH = 42;
      const pillX = cardX + 20;
      const pillY = cardTop - 72;
      page.drawRectangle({
        x: pillX,
        y: pillY,
        width: pillW,
        height: pillH,
        color: rgb(1, 1, 1),
        borderColor: gold,
        borderWidth: 1,
      });
      const drawW = 112;
      const drawH = (embeddedLogo.height / embeddedLogo.width) * drawW;
      page.drawImage(embeddedLogo, {
        x: pillX + (pillW - drawW) / 2,
        y: pillY + (pillH - drawH) / 2,
        width: drawW,
        height: drawH,
      });
      titleStartX = pillX + pillW + 16;
    } catch {
      // Skip logo cleanly if embedding fails
    }
  }

  page.drawText((values.institution_name ?? "").toUpperCase(), {
    x: titleStartX,
    y: cardTop - 32,
    size: 8.5,
    font: bold,
    color: rgb(0.996, 0.953, 0.78),
  });
  const titleLines = wrapText(
    values.exam_title ?? "",
    serifBold,
    18,
    cardX + cardW - titleStartX - 140
  );
  page.drawText(titleLines[0] ?? "", {
    x: titleStartX,
    y: cardTop - 56,
    size: 18,
    font: serifBold,
    color: rgb(1, 1, 1),
  });
  page.drawText(values.campus ?? "", {
    x: titleStartX,
    y: cardTop - 76,
    size: 9.8,
    font: regular,
    color: rgb(0.85, 0.89, 0.95),
  });

  page.drawRectangle({
    x: cardX + cardW - 134,
    y: cardTop - 56,
    width: 112,
    height: 28,
    color: gold,
  });
  page.drawText("ADMIT CARD", {
    x: cardX + cardW - 114,
    y: cardTop - 46,
    size: 10,
    font: bold,
    color: rgb(1, 1, 1),
  });

  const rowTop = cardTop - headerH - 28;
  page.drawRectangle({
    x: cardX + 24,
    y: rowTop - 50,
    width: qrImage ? 265 : cardW - 48,
    height: 50,
    color: goldSoft,
    borderColor: gold,
    borderWidth: 1.2,
  });
  page.drawText("HALL TICKET NUMBER", {
    x: cardX + 36,
    y: rowTop - 16,
    size: 8,
    font: bold,
    color: rgb(0.604, 0.357, 0.051),
  });
  page.drawText(values.hall_ticket_no ?? "", {
    x: cardX + 36,
    y: rowTop - 39,
    size: 17,
    font: monoBold,
    color: navy,
  });

  page.drawText(values.student_name ?? "", {
    x: cardX + 24,
    y: rowTop - 80,
    size: 17,
    font: bold,
    color: navy,
  });
  page.drawText(
    [values.class, values.school].filter(Boolean).join("  |  ") || "Candidate",
    {
      x: cardX + 24,
      y: rowTop - 98,
      size: 10.5,
      font: regular,
      color: slate,
    }
  );

  if (qrImage) {
    const qrSize = 112;
    const qrBoxX = cardX + cardW - 24 - (qrSize + 14);
    const qrBoxY = rowTop - qrSize - 14;
    page.drawRectangle({
      x: qrBoxX,
      y: qrBoxY,
      width: qrSize + 14,
      height: qrSize + 24,
      borderColor: border,
      borderWidth: 1,
      color: rgb(1, 1, 1),
    });
    page.drawImage(qrImage, {
      x: qrBoxX + 7,
      y: qrBoxY + 17,
      width: qrSize,
      height: qrSize,
    });
    if (verifyUrl) {
      addQrLinkAnnotation(
        pdfDoc,
        page,
        { x: qrBoxX + 7, y: qrBoxY + 17, width: qrSize, height: qrSize },
        verifyUrl
      );
    }
    page.drawText("SCAN OR TAP TO VERIFY", {
      x: qrBoxX + 14,
      y: qrBoxY + 6,
      size: 6.8,
      font: bold,
      color: slate,
    });
  }

  const tableTop = rowTop - (qrImage ? 146 : 124);
  const rows: Array<[string, string]> = [
    ["EXAMINATION DATE", values.exam_date || "To be announced"],
    ["REPORTING TIME", values.reporting_time || "09:00 AM"],
    ["EXAMINATION CENTRE", values.centre || values.campus || "—"],
    ["VENUE ADDRESS", values.venue || values.campus || "—"],
    [
      "CANDIDATE CONTACT",
      [values.student_phone, values.email].filter(Boolean).join("  •  ") || "—",
    ],
    ["HELPLINE", values.helpline || DEFAULT_INSTITUTION.helplinePhones],
  ];

  let yCursor = tableTop;
  const labelColW = 148;
  const rowH = 34;

  for (const [label, val] of rows) {
    const valLines = wrapText(val, bold, 10, cardW - 48 - labelColW - 20);
    const dynamicH = Math.max(rowH, valLines.length * 14 + 14);

    page.drawRectangle({
      x: cardX + 24,
      y: yCursor - dynamicH,
      width: labelColW,
      height: dynamicH,
      color: canvas,
      borderColor: border,
      borderWidth: 0.75,
    });
    page.drawRectangle({
      x: cardX + 24 + labelColW,
      y: yCursor - dynamicH,
      width: cardW - 48 - labelColW,
      height: dynamicH,
      color: rgb(1, 1, 1),
      borderColor: border,
      borderWidth: 0.75,
    });

    page.drawText(label, {
      x: cardX + 34,
      y: yCursor - 21,
      size: 8.5,
      font: bold,
      color: slate,
    });

    let lineY = yCursor - 20;
    for (const line of valLines.slice(0, 3)) {
      page.drawText(line, {
        x: cardX + 34 + labelColW,
        y: lineY,
        size: 10,
        font: bold,
        color: navy,
      });
      lineY -= 14;
    }

    yCursor -= dynamicH;
  }

  const instTop = yCursor - 24;
  const instH = 114;
  page.drawRectangle({
    x: cardX + 24,
    y: instTop - instH,
    width: cardW - 48,
    height: instH,
    color: canvas,
    borderColor: border,
    borderWidth: 1,
  });
  page.drawText("IMPORTANT INSTRUCTIONS TO CANDIDATES", {
    x: cardX + 36,
    y: instTop - 20,
    size: 9,
    font: bold,
    color: navy,
  });

  const instructions = [
    "1. Carry a printed copy of this Hall Ticket along with a valid school/college photo ID card.",
    "2. Report to the examination venue at least 30 minutes prior to the reporting time.",
    qrImage
      ? "3. Present the tamper-proof QR code above at the gate for PIN-verified check-in."
      : "3. Present your Hall Ticket Number at the examination gate for verification.",
    "4. Mobile phones, smartwatches, and electronic gadgets are strictly prohibited inside the hall.",
    "5. Retain this Hall Ticket safely until final results and scholarship announcements.",
  ];
  let instY = instTop - 40;
  for (const line of instructions) {
    page.drawText(line, { x: cardX + 36, y: instY, size: 8.8, font: regular, color: slate });
    instY -= 15;
  }

  const sigY = margin + 92;
  page.drawLine({ start: { x: cardX + 42, y: sigY }, end: { x: cardX + 210, y: sigY }, thickness: 1, color: navy });
  page.drawText("Candidate's Signature", { x: cardX + 74, y: sigY - 15, size: 9.5, font: bold, color: navy });
  page.drawLine({ start: { x: cardX + cardW - 230, y: sigY }, end: { x: cardX + cardW - 42, y: sigY }, thickness: 1, color: navy });
  page.drawText("Controller of Examinations / Principal", { x: cardX + cardW - 220, y: sigY - 15, size: 9.5, font: bold, color: navy });

  const footerH = 42;
  page.drawRectangle({
    x: cardX,
    y: margin,
    width: cardW,
    height: footerH,
    color: goldSoft,
    borderColor: gold,
    borderWidth: 0.75,
  });
  const footerLine = wrapText(
    `${values.institution_address}  |  Helpline: ${values.helpline}`,
    regular,
    7.8,
    cardW - 36
  );
  page.drawText(footerLine[0] ?? "", { x: cardX + 18, y: margin + 23, size: 7.8, font: regular, color: slate });
  page.drawText(DEFAULT_INSTITUTION.tagline, {
    x: cardX + 18,
    y: margin + 10,
    size: 7.5,
    font: bold,
    color: rgb(0.604, 0.357, 0.051),
  });

  const saved = await pdfDoc.save();
  return Buffer.from(saved);
}

/**
 * Builds the built-in Trisha A4 Admit Card as crisp SVG and rasterizes to PNG via `sharp`.
 */
async function generateStructuredTrishaPng(
  data: HallTicketRenderData,
  qrBuffer: Buffer | null
): Promise<Buffer> {
  const W = A4_PNG_WIDTH;
  const H = A4_PNG_HEIGHT;
  const values = buildMergeMap(data);

  const tableRows: Array<[string, string]> = [
    ["EXAMINATION DATE", values.exam_date || "To be announced"],
    ["REPORTING TIME", values.reporting_time || "09:00 AM"],
    ["EXAMINATION CENTRE", values.centre || values.campus || "—"],
    ["VENUE ADDRESS", values.venue || values.campus || "—"],
    [
      "CANDIDATE CONTACT",
      [values.student_phone, values.email].filter(Boolean).join(" • ") || "—",
    ],
    ["HELPLINE", values.helpline || DEFAULT_INSTITUTION.helplinePhones],
  ];

  let yCursor = 670;
  const rowsSvg = tableRows
    .map(([label, val]) => {
      const lines = wrapTextByChars(val, 52).slice(0, 2);
      const rowH = Math.max(72, lines.length * 32 + 34);
      const textSvg = lines
        .map(
          (line, idx) =>
            `<text x="445" y="${yCursor + 44 + idx * 30}" font-family="Arial, sans-serif" font-size="22" font-weight="700" fill="#0B1F3A">${escapeXml(line)}</text>`
        )
        .join("");
      const block = `
        <rect x="115" y="${yCursor}" width="305" height="${rowH}" fill="#FAF8F5" stroke="#CBD5E1" stroke-width="1.5"/>
        <rect x="420" y="${yCursor}" width="705" height="${rowH}" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.5"/>
        <text x="138" y="${yCursor + 44}" font-family="Arial, sans-serif" font-size="18" font-weight="700" fill="#475569">${escapeXml(label)}</text>
        ${textSvg}
      `;
      yCursor += rowH;
      return block;
    })
    .join("");

  const instTop = yCursor + 42;
  const qrBoxSvg = qrBuffer
    ? `
      <rect x="880" y="318" width="245" height="275" rx="8" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2"/>
      <text x="1002" y="576" text-anchor="middle" font-family="Arial, sans-serif" font-size="15" font-weight="700" fill="#475569">GATE VERIFICATION QR</text>
    `
    : "";

  const localLogoBytes = loadLocalDefaultLogoBytes();
  const logoBadgeSvg = localLogoBytes
    ? `<rect x="108" y="114" width="256" height="88" rx="10" fill="#FFFFFF" stroke="#D98218" stroke-width="2.5"/>`
    : "";
  const headerTextX = localLogoBytes ? 392 : 115;

  const svg = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${W}" height="${H}" fill="#FFFFFF"/>
    <rect x="65" y="65" width="1110" height="1624" rx="12" fill="#FFFFFF" stroke="#0B1F3A" stroke-width="5"/>
    <rect x="65" y="65" width="1110" height="195" fill="#0B1F3A"/>
    <rect x="65" y="260" width="1110" height="12" fill="#D98218"/>

    ${logoBadgeSvg}
    <text x="${headerTextX}" y="128" font-family="Arial, sans-serif" font-size="18" font-weight="700" fill="#FEF3C7" letter-spacing="2">${escapeXml((values.institution_name ?? "").toUpperCase())}</text>
    <text x="${headerTextX}" y="178" font-family="Georgia, serif" font-size="36" font-weight="700" fill="#FFFFFF">${escapeXml((values.exam_title ?? "").slice(0, 26))}</text>
    <text x="${headerTextX}" y="220" font-family="Arial, sans-serif" font-size="21" fill="#E2E8F0">${escapeXml(values.campus ?? "")}</text>

    <rect x="915" y="125" width="215" height="58" rx="6" fill="#D98218"/>
    <text x="1022" y="162" text-anchor="middle" font-family="Arial, sans-serif" font-size="22" font-weight="700" fill="#FFFFFF">ADMIT CARD</text>

    <rect x="115" y="325" width="${qrBuffer ? 590 : 1010}" height="106" rx="8" fill="#FFF8EB" stroke="#D98218" stroke-width="3"/>
    <text x="142" y="362" font-family="Arial, sans-serif" font-size="17" font-weight="700" fill="#9A5B0D" letter-spacing="1">HALL TICKET NUMBER</text>
    <text x="142" y="408" font-family="Courier New, monospace" font-size="38" font-weight="700" fill="#0B1F3A">${escapeXml(values.hall_ticket_no ?? "")}</text>

    <text x="115" y="495" font-family="Arial, sans-serif" font-size="36" font-weight="700" fill="#0B1F3A">${escapeXml(values.student_name ?? "")}</text>
    <text x="115" y="535" font-family="Arial, sans-serif" font-size="22" fill="#475569">${escapeXml([values.class, values.school].filter(Boolean).join("  |  ") || "Candidate")}</text>

    ${qrBoxSvg}
    ${rowsSvg}

    <rect x="115" y="${instTop}" width="1010" height="240" rx="8" fill="#FAF8F5" stroke="#CBD5E1" stroke-width="2"/>
    <text x="142" y="${instTop + 42}" font-family="Arial, sans-serif" font-size="19" font-weight="700" fill="#0B1F3A">IMPORTANT INSTRUCTIONS TO CANDIDATES</text>
    <text x="142" y="${instTop + 82}" font-family="Arial, sans-serif" font-size="18" fill="#334155">1. Carry this Hall Ticket along with a valid school/college photo ID card.</text>
    <text x="142" y="${instTop + 116}" font-family="Arial, sans-serif" font-size="18" fill="#334155">2. Report to the examination venue at least 30 minutes before reporting time.</text>
    <text x="142" y="${instTop + 150}" font-family="Arial, sans-serif" font-size="18" fill="#334155">${qrBuffer ? "3. Present the tamper-proof QR code above at the gate for PIN-verified check-in." : "3. Present your Hall Ticket Number at the gate for verification."}</text>
    <text x="142" y="${instTop + 184}" font-family="Arial, sans-serif" font-size="18" fill="#334155">4. Mobile phones and smartwatches are strictly prohibited inside the exam hall.</text>
    <text x="142" y="${instTop + 218}" font-family="Arial, sans-serif" font-size="18" fill="#334155">5. Retain this Hall Ticket safely until final results are announced.</text>

    <line x1="150" y1="1495" x2="495" y2="1495" stroke="#0B1F3A" stroke-width="2"/>
    <text x="322" y="1530" text-anchor="middle" font-family="Arial, sans-serif" font-size="20" font-weight="700" fill="#0B1F3A">Candidate&apos;s Signature</text>

    <line x1="705" y1="1495" x2="1095" y2="1495" stroke="#0B1F3A" stroke-width="2"/>
    <text x="900" y="1530" text-anchor="middle" font-family="Arial, sans-serif" font-size="20" font-weight="700" fill="#0B1F3A">Controller of Examinations / Principal</text>

    <rect x="65" y="1595" width="1110" height="94" fill="#FFF8EB" stroke="#D98218" stroke-width="2"/>
    <text x="620" y="1635" text-anchor="middle" font-family="Arial, sans-serif" font-size="16" fill="#475569">${escapeXml(`${values.institution_address}  |  Helpline: ${values.helpline}`)}</text>
    <text x="620" y="1668" text-anchor="middle" font-family="Arial, sans-serif" font-size="16" font-weight="700" fill="#9A5B0D">${escapeXml(DEFAULT_INSTITUTION.tagline)}</text>
  </svg>`;

  const base = sharp(Buffer.from(svg)).png();
  const overlays: OverlayOptions[] = [];

  if (localLogoBytes) {
    try {
      const resizedLogo = await sharp(localLogoBytes)
        .resize(228, 60, { fit: "inside" })
        .png()
        .toBuffer();
      overlays.push({ input: resizedLogo, left: 122, top: 129 });
    } catch {
      // Skip cleanly if logo composite fails
    }
  }

  if (qrBuffer) {
    const resizedQr = await sharp(qrBuffer).resize(215, 215).png().toBuffer();
    overlays.push({ input: resizedQr, left: 895, top: 333 });
  }

  if (overlays.length === 0) return base.toBuffer();
  return base.composite(overlays).png().toBuffer();
}

/**
 * Generates an Image (PNG) Hall Ticket using `sharp`.
 * Supports uploaded PNG/JPEG templates with SVG overlay + optional QR composite,
 * or falls back cleanly to the built-in Trisha A4 Admit Card PNG.
 */
export async function generateHallTicketPng(params: {
  data: HallTicketRenderData;
  templateAssetUrl?: string | null;
  fields?: TemplateFieldConfig[] | null;
  includeQrCode?: boolean;
}): Promise<Buffer> {
  const includeQr = params.includeQrCode !== false;
  const verifyUrl = includeQr
    ? buildVerifyUrl(params.data.examId, params.data.hallTicketNo)
    : null;
  const qrBuffer = verifyUrl ? await generateQrPngBuffer(verifyUrl) : null;

  const isImageAsset =
    Boolean(params.templateAssetUrl) &&
    !params.templateAssetUrl!.startsWith("data:application/pdf") &&
    !params.templateAssetUrl!.toLowerCase().endsWith(".pdf");

  if (!isImageAsset || !params.templateAssetUrl) {
    return generateStructuredTrishaPng(params.data, qrBuffer);
  }

  const { bytes } = await fetchAssetBytes(params.templateAssetUrl);
  const srcMeta = await sharp(Buffer.from(bytes)).metadata();
  const targetWidth = A4_PNG_WIDTH;
  const targetHeight =
    srcMeta.width && srcMeta.height
      ? Math.round(targetWidth * (srcMeta.height / srcMeta.width))
      : A4_PNG_HEIGHT;
  const bg = await sharp(Buffer.from(bytes))
    .resize(targetWidth, targetHeight, { fit: "fill" })
    .png()
    .toBuffer();

  const values = buildMergeMap(params.data);
  const fields =
    params.fields && params.fields.length > 0 ? params.fields : DEFAULT_TEMPLATE_FIELDS;

  const scale = targetWidth / A4_WIDTH_PT;
  const textEls: string[] = [];
  const composites: OverlayOptions[] = [];

  for (const field of fields) {
    if (field.key === "qr_code") {
      if (!includeQr || !qrBuffer) continue;
      const sizePx = Math.round(((field.sizePct ?? 18) / 100) * targetWidth);
      const left = Math.round((field.xPct / 100) * targetWidth);
      const top = Math.round((field.yPct / 100) * targetHeight);
      const qrResized = await sharp(qrBuffer).resize(sizePx, sizePx).png().toBuffer();
      composites.push({ input: qrResized, left, top });
      continue;
    }

    const rawText = values[field.key] ?? "";
    if (!rawText) continue;

    let fontPx = Math.round(Math.max(6, Math.min(48, field.fontSize || 12)) * scale);
    const xPx = Math.round((field.xPct / 100) * targetWidth);
    const maxWidthPx = ((field.maxWidthPct ?? 55) / 100) * targetWidth;
    const approxWidth = rawText.length * fontPx * 0.56;
    if (approxWidth > maxWidthPx) {
      const shrunk = Math.max(
        Math.round(7.5 * scale),
        Math.floor(fontPx * (maxWidthPx / approxWidth))
      );
      if (shrunk >= Math.round(fontPx * 0.75)) {
        fontPx = shrunk;
      }
    }
    const yPx = Math.round((field.yPct / 100) * targetHeight) + fontPx;
    const anchor =
      field.align === "center" ? "middle" : field.align === "right" ? "end" : "start";
    const weight = field.fontWeight === "bold" ? "700" : "400";
    const maxChars = Math.max(8, Math.floor(maxWidthPx / (fontPx * 0.56)));
    const lines = wrapTextByChars(rawText, maxChars).slice(0, 2);

    lines.forEach((line, idx) => {
      textEls.push(
        `<text x="${xPx}" y="${yPx + Math.round(idx * fontPx * 1.28)}" text-anchor="${anchor}" font-family="Arial, sans-serif" font-size="${fontPx}" font-weight="${weight}" fill="${escapeXml(field.color || "#0B1F3A")}">${escapeXml(line)}</text>`
      );
    });
  }

  if (textEls.length > 0) {
    const overlaySvg = `<svg width="${targetWidth}" height="${targetHeight}" xmlns="http://www.w3.org/2000/svg">${textEls.join("")}</svg>`;
    composites.unshift({ input: Buffer.from(overlaySvg), left: 0, top: 0 });
  }

  return sharp(bg).composite(composites).png().toBuffer();
}

/**
 * Mode B — Compiles Handlebars HTML/CSS template with optional embedded QR data URI.
 */
export async function generateHtmlHallTicketPdf(params: {
  data: HallTicketRenderData;
  htmlTemplate?: string | null;
  includeQrCode?: boolean;
}): Promise<{ pdfBuffer: Buffer; htmlRendered: string; engine: "playwright" | "pdf-lib-fallback" }> {
  const includeQr = params.includeQrCode !== false;
  const verifyUrl = buildVerifyUrl(params.data.examId, params.data.hallTicketNo);
  const qrDataUri = includeQr ? await generateQrDataUri(verifyUrl) : "";
  const values = {
    ...buildMergeMap(params.data),
    include_qr: includeQr,
    qr_data_uri: qrDataUri,
  };
  const compiled = Handlebars.compile(params.htmlTemplate?.trim() || DEFAULT_HTML_TEMPLATE);
  const htmlRendered = compiled(values);

  try {
    const pwModuleName = "playwright";
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const pw = (await import(/* webpackIgnore: true */ pwModuleName)) as any;
    const browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
    try {
      const page = await browser.newPage();
      await page.setContent(htmlRendered, { waitUntil: "networkidle" });
      const pdfBytes = await page.pdf({
        format: "A4",
        printBackground: true,
        margin: { top: "10mm", right: "10mm", bottom: "10mm", left: "10mm" },
      });
      return {
        pdfBuffer: Buffer.from(pdfBytes),
        htmlRendered,
        engine: "playwright",
      };
    } finally {
      await browser.close();
    }
  } catch {
    const qrBuffer = includeQr ? await generateQrPngBuffer(verifyUrl) : null;
    const pdfBuffer = await generateStructuredTrishaPdf(params.data, qrBuffer);
    return {
      pdfBuffer,
      htmlRendered,
      engine: "pdf-lib-fallback",
    };
  }
}

/**
 * Legacy helper returning PDF buffer directly.
 */
export async function renderHallTicketPdf(params: {
  mode: "PDF_OVERLAY" | "HTML";
  data: HallTicketRenderData;
  templateAssetUrl?: string | null;
  templateFields?: TemplateFieldConfig[] | null;
  htmlTemplate?: string | null;
  includeQrCode?: boolean;
}): Promise<Buffer> {
  if (params.mode === "HTML") {
    const result = await generateHtmlHallTicketPdf({
      data: params.data,
      htmlTemplate: params.htmlTemplate,
      includeQrCode: params.includeQrCode,
    });
    return result.pdfBuffer;
  }

  return generateOverlayHallTicketPdf({
    data: params.data,
    templateAssetUrl: params.templateAssetUrl,
    fields: params.templateFields,
    includeQrCode: params.includeQrCode,
  });
}

/**
 * Unified Hall Ticket Media Generator — outputs either PDF or high-res PNG Image,
 * honoring the per-exam `includeQrCode` toggle.
 */
export async function renderHallTicketMedia(params: {
  mode: "PDF_OVERLAY" | "HTML";
  outputFormat: "PDF" | "IMAGE";
  includeQrCode: boolean;
  data: HallTicketRenderData;
  templateAssetUrl?: string | null;
  templateFields?: TemplateFieldConfig[] | null;
  htmlTemplate?: string | null;
}): Promise<{
  buffer: Buffer;
  contentType: "application/pdf" | "image/png";
  extension: "pdf" | "png";
}> {
  if (params.outputFormat === "IMAGE") {
    const buffer = await generateHallTicketPng({
      data: params.data,
      templateAssetUrl: params.mode === "PDF_OVERLAY" ? params.templateAssetUrl : null,
      fields: params.templateFields,
      includeQrCode: params.includeQrCode,
    });
    return { buffer, contentType: "image/png", extension: "png" };
  }

  const buffer = await renderHallTicketPdf({
    mode: params.mode,
    data: params.data,
    templateAssetUrl: params.templateAssetUrl,
    templateFields: params.templateFields,
    htmlTemplate: params.htmlTemplate,
    includeQrCode: params.includeQrCode,
  });
  return { buffer, contentType: "application/pdf", extension: "pdf" };
}
