export interface ColumnMapping {
  fullName?: string;
  email?: string;
  studentPhone?: string;
  parentPhone?: string;
  centre?: string;
  classOrCategory?: string;
  schoolOrCollege?: string;
  district?: string;
  custom_1?: string;
  custom_2?: string;
}

export interface CodeLookupEntry {
  matchValue: string; // e.g., "Katapadi / Udupi"
  code: string; // e.g., "UDU"
  venue?: string; // Optional venue override for centres
}

export interface CodeLookupsConfig {
  prefix?: string; // e.g., "DISHA26"
  year?: string; // e.g., "26"
  centres: CodeLookupEntry[];
  classes: CodeLookupEntry[];
}

const MATCH_RULES: Array<{
  field: keyof ColumnMapping;
  keywords: string[];
  exclude?: string[];
}> = [
  {
    field: "fullName",
    keywords: ["student name", "full name", "candidate name", "name of the student", "name"],
    exclude: ["school", "college", "father", "mother", "parent", "centre", "center", "exam"],
  },
  {
    field: "email",
    keywords: ["email address", "email id", "student email", "e-mail", "email"],
  },
  {
    field: "parentPhone",
    keywords: ["parent mobile", "parent phone", "parent whatsapp", "father mobile", "mother mobile", "guardian", "parent"],
  },
  {
    field: "studentPhone",
    keywords: ["student mobile", "student phone", "whatsapp", "mobile number", "phone number", "contact number", "mobile", "phone"],
    exclude: ["parent", "father", "mother", "guardian"],
  },
  {
    field: "centre",
    keywords: ["exam centre", "exam center", "test centre", "centre", "center", "campus", "branch", "location"],
  },
  {
    field: "classOrCategory",
    keywords: ["class", "category", "course", "stream", "grade", "standard", "puc", "level"],
  },
  {
    field: "schoolOrCollege",
    keywords: ["school", "college", "institution", "current school"],
  },
  {
    field: "district",
    keywords: ["district", "city", "taluk", "town"],
  },
];

/**
 * Case-insensitively auto-maps arbitrary Google Form Sheet headers to ExamFlow fields.
 */
export function autoMapHeaders(headers: string[]): ColumnMapping {
  const mapping: ColumnMapping = {};
  const usedHeaders = new Set<string>();

  for (const rule of MATCH_RULES) {
    for (const keyword of rule.keywords) {
      const found = headers.find((header) => {
        if (!header || usedHeaders.has(header)) return false;
        const lower = header.toLowerCase();
        if (rule.exclude?.some((ex) => lower.includes(ex))) return false;
        return lower.includes(keyword);
      });
      if (found) {
        mapping[rule.field] = found;
        usedHeaders.add(found);
        break;
      }
    }
  }

  return mapping;
}

/**
 * Resolves a form response value against a Value-to-Code lookup list (case-insensitive substring/exact match).
 */
export function resolveLookupEntry(
  rawValue: string | null | undefined,
  entries: CodeLookupEntry[] | undefined,
  fallbackCode = "GEN"
): { code: string; venue?: string } {
  const value = (rawValue ?? "").trim();
  if (!value || !entries || entries.length === 0) {
    return {
      code: value
        ? value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 6) || fallbackCode
        : fallbackCode,
    };
  }

  const lowerVal = value.toLowerCase();

  // 1. Exact match first
  const exact = entries.find((e) => e.matchValue.trim().toLowerCase() === lowerVal);
  if (exact) return { code: exact.code.trim().toUpperCase(), venue: exact.venue };

  // 2. Partial match either direction
  const partial = entries.find((e) => {
    const m = e.matchValue.trim().toLowerCase();
    return m.length > 0 && (lowerVal.includes(m) || m.includes(lowerVal));
  });
  if (partial) return { code: partial.code.trim().toUpperCase(), venue: partial.venue };

  return {
    code: value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 6) || fallbackCode,
  };
}

/**
 * Renders a Hall Ticket Number using pattern tokens:
 * `{PREFIX}`, `{YEAR}`, `{CENTRE_CODE}`, `{CLASS_CODE}`, `{SEQ:3}`, `{SEQ:4}`, `{SEQ:5}`.
 */
export function formatHallTicketNumber(params: {
  pattern: string;
  sequence: number;
  prefix?: string;
  year?: string;
  centreCode?: string;
  classCode?: string;
}): string {
  const currentYear = params.year?.trim() || String(new Date().getFullYear()).slice(-2);
  const prefix = params.prefix?.trim() || "EXAM";
  const centreCode = params.centreCode?.trim() || "GEN";
  const classCode = params.classCode?.trim() || "";

  let output = params.pattern
    .replace(/\{PREFIX\}/gi, prefix)
    .replace(/\{YEAR\}/gi, currentYear)
    .replace(/\{CENTRE_CODE\}/gi, centreCode)
    .replace(/\{CLASS_CODE\}/gi, classCode);

  output = output.replace(/\{SEQ(?::(\d+))?\}/gi, (_, padRaw?: string) => {
    const pad = Math.min(Math.max(Number(padRaw ?? "4") || 4, 1), 8);
    return String(params.sequence).padStart(pad, "0");
  });

  return output.replace(/--+/g, "-").replace(/^-|-$/g, "");
}

/**
 * Helper for live pattern preview in the Exam Creation Wizard.
 */
export function previewHallTicketPattern(
  pattern: string,
  lookups?: CodeLookupsConfig | null,
  sampleSequence = 1
): string {
  const sampleCentre = lookups?.centres?.[0]?.code || "UDU";
  const sampleClass = lookups?.classes?.[0]?.code || "10";
  return formatHallTicketNumber({
    pattern: pattern || "DISHA26-{CENTRE_CODE}-{CLASS_CODE}{SEQ:4}",
    sequence: sampleSequence,
    prefix: lookups?.prefix || "DISHA26",
    year: lookups?.year || String(new Date().getFullYear()).slice(-2),
    centreCode: sampleCentre,
    classCode: sampleClass,
  });
}
