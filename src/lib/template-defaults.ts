export interface TemplateFieldConfig {
  id: string;
  key: string;
  label: string;
  xPct: number;
  yPct: number;
  fontSize: number;
  fontWeight: "regular" | "bold";
  color: string;
  align: "left" | "center" | "right";
  maxWidthPct?: number;
  sizePct?: number;
}

export const PLACEHOLDER_FIELDS: Array<{ key: string; label: string; isQr?: boolean }> = [
  { key: "student_name", label: "Candidate Name" },
  { key: "hall_ticket_no", label: "Hall Ticket No" },
  { key: "class", label: "Class / Category" },
  { key: "school", label: "Name of the School" },
  { key: "parent_phone", label: "Parent Contact No" },
  { key: "student_phone", label: "Student Contact No" },
  { key: "email", label: "Student Email" },
  { key: "district", label: "District" },
  { key: "centre", label: "Exam Centre" },
  { key: "venue", label: "Venue Address" },
  { key: "exam_date", label: "Exam Date" },
  { key: "reporting_time", label: "Reporting Time" },
  { key: "custom_1", label: "Custom Column 1" },
  { key: "custom_2", label: "Custom Column 2" },
  { key: "qr_code", label: "Verification QR Code", isQr: true },
];

export const DEFAULT_TEMPLATE_FIELDS: TemplateFieldConfig[] = [
  { id: "ht_no", key: "hall_ticket_no", label: "Hall Ticket No", xPct: 10, yPct: 24, fontSize: 16, fontWeight: "bold", color: "#D98218", align: "left", maxWidthPct: 50 },
  { id: "name", key: "student_name", label: "Student Name", xPct: 10, yPct: 31, fontSize: 15, fontWeight: "bold", color: "#0B1F3A", align: "left", maxWidthPct: 55 },
  { id: "class", key: "class", label: "Class / Category", xPct: 10, yPct: 37, fontSize: 12, fontWeight: "regular", color: "#1E293B", align: "left", maxWidthPct: 55 },
  { id: "school", key: "school", label: "School / College", xPct: 10, yPct: 43, fontSize: 11, fontWeight: "regular", color: "#334155", align: "left", maxWidthPct: 55 },
  { id: "venue", key: "venue", label: "Venue Address", xPct: 10, yPct: 50, fontSize: 11, fontWeight: "regular", color: "#0B1F3A", align: "left", maxWidthPct: 80 },
  { id: "date", key: "exam_date", label: "Exam Date", xPct: 10, yPct: 58, fontSize: 12, fontWeight: "bold", color: "#0B1F3A", align: "left", maxWidthPct: 40 },
  { id: "time", key: "reporting_time", label: "Reporting Time", xPct: 52, yPct: 58, fontSize: 12, fontWeight: "bold", color: "#0B1F3A", align: "left", maxWidthPct: 38 },
  { id: "qr", key: "qr_code", label: "Verification QR Code", xPct: 72, yPct: 24, fontSize: 12, fontWeight: "regular", color: "#0B1F3A", align: "left", sizePct: 19 },
];

/**
 * Exact coordinate preset matching the official Trisha DISHA Scholarship Test
 * Hall Ticket templates (both SSLC & PUC blank PDFs share this table geometry).
 */
export const DISHA_TEMPLATE_FIELDS: TemplateFieldConfig[] = [
  { id: "disha_name", key: "student_name", label: "Candidate Name", xPct: 34.5, yPct: 20.6, fontSize: 12, fontWeight: "bold", color: "#0B1F3A", align: "left", maxWidthPct: 55 },
  { id: "disha_ht", key: "hall_ticket_no", label: "Hall Ticket No", xPct: 34.5, yPct: 25.8, fontSize: 13, fontWeight: "bold", color: "#0B1F3A", align: "left", maxWidthPct: 55 },
  { id: "disha_class", key: "class", label: "Class", xPct: 34.5, yPct: 30.8, fontSize: 12, fontWeight: "regular", color: "#0B1F3A", align: "left", maxWidthPct: 55 },
  { id: "disha_school", key: "school", label: "Name of the School", xPct: 34.5, yPct: 36.2, fontSize: 11.5, fontWeight: "regular", color: "#0B1F3A", align: "left", maxWidthPct: 55 },
  { id: "disha_parent", key: "parent_phone", label: "Parent Contact Number", xPct: 34.5, yPct: 43.6, fontSize: 12, fontWeight: "regular", color: "#0B1F3A", align: "left", maxWidthPct: 55 },
  { id: "disha_district", key: "district", label: "District", xPct: 34.5, yPct: 48.7, fontSize: 12, fontWeight: "regular", color: "#0B1F3A", align: "left", maxWidthPct: 55 },
  { id: "disha_centre", key: "venue", label: "Exam Centre", xPct: 34.5, yPct: 54.0, fontSize: 11, fontWeight: "bold", color: "#0B1F3A", align: "left", maxWidthPct: 55 },
  { id: "disha_qr", key: "qr_code", label: "Verification QR Code", xPct: 80.5, yPct: 79.0, fontSize: 12, fontWeight: "regular", color: "#0B1F3A", align: "left", sizePct: 14 },
];

export { DEFAULT_HTML_TEMPLATE } from "@/lib/html-template-default";
