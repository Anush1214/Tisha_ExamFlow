import type { TemplateFieldConfig } from "@/lib/template-defaults";

interface TextRun {
  str: string;
  xPt: number;
  yTopPt: number; // distance from TOP edge of page
  widthPt: number;
  heightPt: number;
}

interface TextLine {
  yTopPt: number;
  xMinPt: number;
  xMaxPt: number;
  heightPt: number;
  text: string;
  runs: TextRun[];
}

const LABEL_PATTERNS: Array<{
  key: string;
  label: string;
  patterns: string[];
  exclude?: string[];
  bold?: boolean;
}> = [
  {
    key: "student_name",
    label: "Candidate Name",
    patterns: ["candidate name", "student name", "name of the candidate", "name of candidate", "full name", "student's name"],
    exclude: ["school", "college", "father", "mother", "parent", "exam"],
    bold: true,
  },
  {
    key: "hall_ticket_no",
    label: "Hall Ticket No",
    patterns: ["hall ticket no", "hall ticket number", "admit card no", "register no", "registration no", "reg no", "roll no", "roll number"],
    exclude: ["carry", "must", "soft copy", "hard copy"],
    bold: true,
  },
  {
    key: "class",
    label: "Class / Category",
    patterns: ["class", "course", "stream", "standard", "category", "grade", "programme"],
    exclude: ["sslc students", "puc students"],
  },
  {
    key: "school",
    label: "Name of the School",
    patterns: ["name of the school", "name of school", "school / college", "school name", "college name", "current school", "institution"],
    exclude: ["id card", "aadhaar", "carry"],
  },
  {
    key: "parent_phone",
    label: "Parent Contact Number",
    patterns: ["parent contact", "parent mobile", "parent phone", "father mobile", "father phone", "guardian mobile", "guardian contact", "parent whatsapp"],
  },
  {
    key: "student_phone",
    label: "Student Contact Number",
    patterns: ["student contact", "student mobile", "student phone", "candidate mobile", "mobile number", "contact number", "phone number"],
    exclude: ["parent", "father", "mother", "guardian", "for more info"],
  },
  {
    key: "email",
    label: "Student Email",
    patterns: ["email address", "email id", "student email", "e-mail", "email"],
  },
  {
    key: "district",
    label: "District",
    patterns: ["district", "taluk", "city / district"],
  },
  {
    key: "venue",
    label: "Exam Centre",
    patterns: ["exam centre", "exam center", "examination centre", "examination center", "test centre", "test center", "centre / venue", "venue address", "venue"],
    exclude: ["reach the exam centre", "report to"],
    bold: true,
  },
];

/**
 * Groups nearby pdf.js text runs into clean logical segments on the same row
 * so table labels stay separated from any printed values further to the right.
 */
function groupRunsIntoSegments(runs: TextRun[]): TextLine[] {
  const clean = runs.filter((r) => r.str.trim().length > 0);
  clean.sort((a, b) => a.yTopPt - b.yTopPt || a.xPt - b.xPt);

  const rowBuckets: TextRun[][] = [];
  for (const run of clean) {
    const existing = rowBuckets.find(
      (bucket) =>
        Math.abs((bucket[0]?.yTopPt ?? 0) - run.yTopPt) <= Math.max(6, run.heightPt * 0.65)
    );
    if (existing) existing.push(run);
    else rowBuckets.push([run]);
  }

  const segments: TextLine[] = [];

  for (const bucket of rowBuckets) {
    bucket.sort((a, b) => a.xPt - b.xPt);
    let current: TextRun[] = [];

    for (const run of bucket) {
      if (current.length === 0) {
        current.push(run);
        continue;
      }
      const prev = current[current.length - 1]!;
      const gap = run.xPt - (prev.xPt + prev.widthPt);
      // Break into separate segment if there is a clear column gap (> 22pt)
      if (gap > 22) {
        segments.push(buildSegment(current));
        current = [run];
      } else {
        current.push(run);
      }
    }
    if (current.length > 0) {
      segments.push(buildSegment(current));
    }
  }

  return segments;
}

function buildSegment(runs: TextRun[]): TextLine {
  const xMinPt = Math.min(...runs.map((r) => r.xPt));
  const xMaxPt = Math.max(...runs.map((r) => r.xPt + r.widthPt));
  const yTopPt = runs.reduce((acc, r) => acc + r.yTopPt, 0) / runs.length;
  const heightPt = Math.max(...runs.map((r) => r.heightPt));
  const text = runs
    .map((r) => r.str)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
  return { yTopPt, xMinPt, xMaxPt, heightPt, text, runs };
}

/**
 * Automatically detects blank label->value slots inside ANY uploaded PDF template
 * using `pdfjs-dist` text coordinates.
 *
 * Works across arbitrary page sizes & layouts (tables, forms, landscape/portrait).
 * Safely skips labels that already have printed text immediately to their right.
 */
export function detectFieldsFromPdfText(
  rawRuns: TextRun[],
  pageWidthPt: number,
  pageHeightPt: number
): TemplateFieldConfig[] {
  if (rawRuns.length === 0 || pageWidthPt <= 0 || pageHeightPt <= 0) {
    return [];
  }

  const segments = groupRunsIntoSegments(rawRuns);

  // Also merge vertically stacked 2-line left-column labels (e.g., "NAME OF THE" + "SCHOOL")
  const expanded: TextLine[] = [...segments];
  for (let i = 0; i < segments.length - 1; i++) {
    const a = segments[i]!;
    const b = segments[i + 1]!;
    const yDiff = b.yTopPt - a.yTopPt;
    if (
      yDiff > 4 &&
      yDiff < 24 &&
      Math.abs(a.xMinPt - b.xMinPt) < 18 &&
      a.xMinPt < pageWidthPt * 0.42
    ) {
      expanded.push({
        yTopPt: (a.yTopPt + b.yTopPt) / 2,
        xMinPt: Math.min(a.xMinPt, b.xMinPt),
        xMaxPt: Math.max(a.xMaxPt, b.xMaxPt),
        heightPt: Math.max(a.heightPt, b.heightPt),
        text: `${a.text} ${b.text}`.replace(/\s+/g, " ").trim(),
        runs: [...a.runs, ...b.runs],
      });
    }
  }

  interface MatchedSlot {
    key: string;
    label: string;
    seg: TextLine;
    bold: boolean;
  }

  const matches: MatchedSlot[] = [];
  const usedKeys = new Set<string>();

  for (const spec of LABEL_PATTERNS) {
    if (usedKeys.has(spec.key)) continue;

    // Prefer labels located in the left half of the page with NO value printed directly to their right
    const candidate = expanded
      .filter((seg) => {
        if (seg.xMinPt > pageWidthPt * 0.55) return false;
        const lower = seg.text.toLowerCase();
        if (spec.exclude?.some((ex) => lower.includes(ex))) return false;
        if (!spec.patterns.some((p) => lower.includes(p))) return false;

        // Skip rows where a printed value already sits immediately to the right
        const hasPrintedValueOnRight = segments.some((other) => {
          if (other === seg) return false;
          const sameRow = Math.abs(other.yTopPt - seg.yTopPt) <= Math.max(10, seg.heightPt * 1.1);
          const toTheRight = other.xMinPt > seg.xMaxPt + 12 && other.xMinPt < pageWidthPt * 0.72;
          return sameRow && toTheRight;
        });
        return !hasPrintedValueOnRight;
      })
      .sort((a, b) => a.xMinPt - b.xMinPt || b.text.length - a.text.length)[0];

    if (candidate) {
      usedKeys.add(spec.key);
      matches.push({
        key: spec.key,
        label: spec.label,
        seg: candidate,
        bold: Boolean(spec.bold),
      });
    }
  }

  if (matches.length === 0) return [];

  // Align all matched values along a single crisp vertical column just past the widest label
  const maxLabelRightPt = Math.max(...matches.map((m) => m.seg.xMaxPt));
  // Add a clean table-divider gutter (~24-40pt), clamped sensibly inside page width
  const alignedValueXPt = Math.min(
    pageWidthPt * 0.58,
    Math.max(pageWidthPt * 0.33, maxLabelRightPt + 24)
  );
  const valueXPct = Number(((alignedValueXPt / pageWidthPt) * 100).toFixed(1));
  const maxWidthPct = Number(
    Math.max(25, Math.min(62, ((pageWidthPt * 0.91 - alignedValueXPt) / pageWidthPt) * 100)).toFixed(1)
  );

  // Estimate comfortable font size from average vertical gap between detected rows
  const sortedYs = matches.map((m) => m.seg.yTopPt).sort((a, b) => a - b);
  let avgGapPt = 40;
  if (sortedYs.length >= 2) {
    const gaps: number[] = [];
    for (let i = 1; i < sortedYs.length; i++) {
      const g = sortedYs[i]! - sortedYs[i - 1]!;
      if (g > 14 && g < 120) gaps.push(g);
    }
    if (gaps.length > 0) {
      avgGapPt = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    }
  }
  const autoFontSize = Math.max(9.5, Math.min(13, Math.round(avgGapPt * 0.28)));

  const fields: TemplateFieldConfig[] = matches
    .sort((a, b) => a.seg.yTopPt - b.seg.yTopPt)
    .map((m) => ({
      id: `auto_${m.key}`,
      key: m.key,
      label: m.label,
      xPct: valueXPct,
      yPct: Number(
        Math.max(2, Math.min(92, ((m.seg.yTopPt - autoFontSize * 0.1) / pageHeightPt) * 100)).toFixed(1)
      ),
      fontSize: m.key === "hall_ticket_no" ? autoFontSize + 1 : autoFontSize,
      fontWeight: m.bold ? "bold" : "regular",
      color: "#0B1F3A",
      align: "left",
      maxWidthPct,
    }));

  // Add optional QR Code cleanly in the lower-right free margin area
  fields.push({
    id: "auto_qr_code",
    key: "qr_code",
    label: "Verification QR Code",
    xPct: 80.5,
    yPct: 79.0,
    fontSize: 12,
    fontWeight: "regular",
    color: "#0B1F3A",
    align: "left",
    sizePct: 12,
  });

  return fields;
}

/**
 * Helper to extract raw text runs from a `pdfjs-dist` page object.
 */
export async function extractPdfPageTextRuns(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  page: any,
  viewportHeightPt: number
): Promise<TextRun[]> {
  const textContent = await page.getTextContent();
  const runs: TextRun[] = [];
  for (const item of textContent.items ?? []) {
    if (!item || typeof item.str !== "string" || !item.transform) continue;
    const str = item.str.trim();
    if (!str) continue;
    const xPt = Number(item.transform[4]) || 0;
    const yBottomPt = Number(item.transform[5]) || 0;
    const heightPt = Math.max(8, Math.abs(Number(item.height) || Number(item.transform[3]) || 10));
    const widthPt = Math.max(0, Number(item.width) || 0);
    runs.push({
      str,
      xPt,
      yTopPt: viewportHeightPt - yBottomPt - heightPt * 0.85,
      widthPt,
      heightPt,
    });
  }
  return runs;
}
