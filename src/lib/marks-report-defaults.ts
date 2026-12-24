import type { TemplateFieldConfig } from "@/lib/template-defaults";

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
