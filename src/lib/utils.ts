import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Merges Tailwind CSS classes cleanly with conflict resolution.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Normalizes an Indian phone number into E.164 digits without `+` (e.g., `919738529738`)
 * as expected by MSG91 WhatsApp Business API v5.
 * Returns null if the number is invalid.
 */
export function normalizeIndianPhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const digits = String(raw).replace(/\D/g, "");
  if (digits.length === 10) {
    return /^[6-9]\d{9}$/.test(digits) ? `91${digits}` : null;
  }
  if (digits.length === 11 && digits.startsWith("0")) {
    const trimmed = digits.slice(1);
    return /^[6-9]\d{9}$/.test(trimmed) ? `91${trimmed}` : null;
  }
  if (digits.length === 12 && digits.startsWith("91")) {
    return /^91[6-9]\d{9}$/.test(digits) ? digits : null;
  }
  return null;
}

/**
 * Extracts the last 10 digits of a phone number for composite deduplication.
 */
export function last10Digits(raw: string | null | undefined): string {
  if (!raw) return "";
  const digits = String(raw).replace(/\D/g, "");
  return digits.slice(-10);
}

/**
 * Generates the composite deduplication key: `normalized_name|last10`.
 * Siblings sharing a parent's phone have different names, so they pass cleanly.
 */
export function buildDedupeKey(fullName: string, phone: string | null | undefined): string {
  const normalizedName = fullName.trim().toLowerCase().replace(/\s+/g, " ");
  const phone10 = last10Digits(phone);
  return `${normalizedName}|${phone10}`;
}

/**
 * Formats a Date in Indian Standard Time (Asia/Kolkata).
 */
export function formatIST(
  date: Date | string | null | undefined,
  options?: Intl.DateTimeFormatOptions
): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...options,
  }).format(d);
}

/**
 * Returns the YYYY-MM-DD string in IST (Asia/Kolkata) for exam-day matching.
 */
export function toISTDateKey(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(d);
  const year = parts.find((p) => p.type === "year")?.value ?? "";
  const month = parts.find((p) => p.type === "month")?.value ?? "";
  const day = parts.find((p) => p.type === "day")?.value ?? "";
  return `${year}-${month}-${day}`;
}

/**
 * Generates a URL-safe slug from an exam title.
 */
export function slugify(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}
