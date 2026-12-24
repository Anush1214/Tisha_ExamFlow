import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  ensureTrackingColumns,
  readAllSheetRows,
  updateSheetTrackingCells,
} from "@/lib/google-sheets";
import {
  formatHallTicketNumber,
  resolveLookupEntry,
  type CodeLookupsConfig,
  type ColumnMapping,
} from "@/lib/pattern-engine";
import {
  DEFAULT_CONFIRM_EMAIL_BODY,
  DEFAULT_CONFIRM_EMAIL_SUBJECT,
  renderMergeTags,
  sendEmailViaAccount,
  wrapTrishaEmailHtml,
} from "@/lib/email";
import { sendMsg91Confirmation } from "@/lib/msg91";
import { buildDedupeKey, formatIST, normalizeIndianPhone } from "@/lib/utils";

export interface SyncExamResult {
  examId: string;
  examTitle: string;
  totalSheetRows: number;
  newValidCount: number;
  duplicateCount: number;
  confirmationsSent: number;
  confirmationsFailed: number;
  errors: string[];
}

function getCellByHeader(
  cells: string[],
  headerMap: Map<string, number>,
  headerName: string | undefined
): string {
  if (!headerName) return "";
  const idx = headerMap.get(headerName.trim().toLowerCase());
  if (idx === undefined) return "";
  return (cells[idx] ?? "").trim();
}

/**
 * Stage 1 — Automatic Sheet Sync Worker (`syncExamSheet`).
 * - Dynamically creates missing tracking columns in Row 1
 * - Composite deduplication (`normalized_name|last10`), sibling-safe
 * - Atomic Hall Ticket sequence increment inside PostgreSQL transaction
 * - Fires instant Email + MSG91 WhatsApp confirmations for new non-duplicate rows
 * - Writes results back dynamically by header name (never hardcodes column letters)
 */
export async function syncExamSheet(examId: string): Promise<SyncExamResult> {
  const exam = await prisma.exam.findUnique({
    where: { id: examId },
    include: { emailAccount: true },
  });

  if (!exam) {
    throw new Error("Exam not found.");
  }

  if (!exam.spreadsheetId) {
    throw new Error("Exam does not have a linked Google Spreadsheet ID.");
  }

  const errors: string[] = [];
  let newValidCount = 0;
  let duplicateCount = 0;
  let confirmationsSent = 0;
  let confirmationsFailed = 0;

  try {
    const { headers, rows } = await readAllSheetRows(
      exam.spreadsheetId,
      exam.sheetTabName || "Form Responses 1"
    );

    const { columnIndexMap } = await ensureTrackingColumns(
      exam.spreadsheetId,
      exam.sheetTabName || "Form Responses 1",
      headers
    );

    const mapping = (exam.columnMappingJson ?? {}) as ColumnMapping;
    const lookups = (exam.codeLookupsJson ?? {
      centres: [],
      classes: [],
    }) as unknown as CodeLookupsConfig;

    // Load existing registrations for this exam to skip already-synced rows and detect duplicates
    const existingRegs = await prisma.studentRegistration.findMany({
      where: { examId: exam.id },
      select: {
        sheetRowIndex: true,
        dedupeKey: true,
        isDuplicate: true,
      },
    });

    const syncedRowIndices = new Set(existingRegs.map((r) => r.sheetRowIndex));
    const seenDedupeToRow = new Map<string, number>();
    for (const reg of existingRegs) {
      if (!reg.isDuplicate && reg.dedupeKey && !seenDedupeToRow.has(reg.dedupeKey)) {
        seenDedupeToRow.set(reg.dedupeKey, reg.sheetRowIndex);
      }
    }

    const sheetUpdates: Array<{
      sheetRowIndex: number;
      values: Record<string, string>;
    }> = [];

    for (const row of rows) {
      if (syncedRowIndices.has(row.sheetRowIndex)) continue;

      const fullName = getCellByHeader(row.cells, columnIndexMap, mapping.fullName);
      if (!fullName) continue; // Ignore incomplete form rows without a student name

      const email = getCellByHeader(row.cells, columnIndexMap, mapping.email) || null;
      const studentPhoneRaw = getCellByHeader(row.cells, columnIndexMap, mapping.studentPhone);
      const parentPhoneRaw = getCellByHeader(row.cells, columnIndexMap, mapping.parentPhone);
      const studentPhoneE164 = normalizeIndianPhone(studentPhoneRaw);
      const parentPhoneE164 = normalizeIndianPhone(parentPhoneRaw);
      const centreRaw = getCellByHeader(row.cells, columnIndexMap, mapping.centre) || null;
      const classRaw = getCellByHeader(row.cells, columnIndexMap, mapping.classOrCategory) || null;
      const schoolOrCollege =
        getCellByHeader(row.cells, columnIndexMap, mapping.schoolOrCollege) || null;

      const extraFields: Record<string, string> = {};
      if (mapping.district) {
        extraFields.district = getCellByHeader(row.cells, columnIndexMap, mapping.district);
      }
      if (mapping.custom_1) {
        extraFields.custom_1 = getCellByHeader(row.cells, columnIndexMap, mapping.custom_1);
      }
      if (mapping.custom_2) {
        extraFields.custom_2 = getCellByHeader(row.cells, columnIndexMap, mapping.custom_2);
      }

      const phoneForKey = studentPhoneE164 || parentPhoneE164 || studentPhoneRaw || parentPhoneRaw;
      const dedupeKey = buildDedupeKey(fullName, phoneForKey);
      const existingRow = seenDedupeToRow.get(dedupeKey);

      // Duplicate check — NEVER issue a second Hall Ticket or resend confirmations
      if (existingRow !== undefined) {
        duplicateCount++;
        const duplicateLabel = `REPEAT (Row ${existingRow})`;

        await prisma.studentRegistration.create({
          data: {
            examId: exam.id,
            sheetRowIndex: row.sheetRowIndex,
            dedupeKey,
            isDuplicate: true,
            duplicateOfRow: existingRow,
            hallTicketNo: null,
            fullName,
            email,
            studentPhoneE164,
            parentPhoneE164,
            centreRaw,
            classOrCategoryRaw: classRaw,
            schoolOrCollege,
            extraFieldsJson: extraFields as Prisma.InputJsonValue,
            ackEmailStatus: duplicateLabel,
            ackWaStatus: duplicateLabel,
          },
        });

        sheetUpdates.push({
          sheetRowIndex: row.sheetRowIndex,
          values: {
            "Hall Ticket No": duplicateLabel,
            "Ack Email Status": duplicateLabel,
            "Ack WA Status": duplicateLabel,
          },
        });
        continue;
      }

      // Resolve short codes & venue address from lookup tables
      const centreResolved = resolveLookupEntry(centreRaw, lookups.centres, "GEN");
      const classResolved = resolveLookupEntry(classRaw, lookups.classes, "");
      const venueResolved = centreResolved.venue || exam.venueDefault || exam.campus;

      // Atomic sequence generation inside PostgreSQL transaction
      const created = await prisma.$transaction(async (tx) => {
        const updatedExam = await tx.exam.update({
          where: { id: exam.id },
          data: { currentSequence: { increment: 1 } },
          select: { currentSequence: true },
        });

        const hallTicketNo = formatHallTicketNumber({
          pattern: exam.regFormatPattern,
          sequence: updatedExam.currentSequence,
          prefix: lookups.prefix,
          year: lookups.year,
          centreCode: centreResolved.code,
          classCode: classResolved.code,
        });

        return tx.studentRegistration.create({
          data: {
            examId: exam.id,
            sheetRowIndex: row.sheetRowIndex,
            dedupeKey,
            isDuplicate: false,
            hallTicketNo,
            fullName,
            email,
            studentPhoneE164,
            parentPhoneE164,
            centreRaw,
            centreCode: centreResolved.code,
            venueResolved,
            classOrCategoryRaw: classRaw,
            classCode: classResolved.code || null,
            schoolOrCollege,
            extraFieldsJson: extraFields as Prisma.InputJsonValue,
            ackEmailStatus: exam.autoSendConfirmation && exam.autoSendEmail ? "PENDING" : "SKIPPED",
            ackWaStatus: exam.autoSendConfirmation && exam.autoSendStudentWa ? "PENDING" : "SKIPPED",
          },
        });
      });

      seenDedupeToRow.set(dedupeKey, row.sheetRowIndex);
      newValidCount++;

      let ackEmailStatus = created.ackEmailStatus ?? "SKIPPED";
      let ackWaStatus = created.ackWaStatus ?? "SKIPPED";
      let sentAt: Date | null = null;
      let lastError: string | null = null;

      // Stage 1 Instant Confirmation
      if (exam.autoSendConfirmation && created.hallTicketNo) {
        const mergeValues = {
          student_name: created.fullName,
          hall_ticket_no: created.hallTicketNo,
          exam_title: exam.title,
          exam_date: formatIST(exam.examDate),
          venue: venueResolved,
          resource_link: exam.resourceLink || "https://trishaedu.com/",
        };

        // Email confirmation
        if (exam.autoSendEmail) {
          if (!created.email) {
            ackEmailStatus = "NO_EMAIL";
          } else if (!exam.emailAccount) {
            ackEmailStatus = "NO_SMTP_ACCOUNT";
          } else {
            try {
              const subject = renderMergeTags(
                exam.confirmEmailSubject || DEFAULT_CONFIRM_EMAIL_SUBJECT,
                mergeValues
              );
              const bodyHtml = renderMergeTags(
                exam.confirmEmailBody || DEFAULT_CONFIRM_EMAIL_BODY,
                mergeValues
              );
              await sendEmailViaAccount(exam.emailAccount, {
                to: created.email,
                subject,
                html: wrapTrishaEmailHtml({
                  title: exam.title,
                  bodyHtml,
                  helpline: exam.helpline || undefined,
                }),
              });
              ackEmailStatus = "SENT";
              sentAt = new Date();
              confirmationsSent++;
            } catch (err) {
              const msg = err instanceof Error ? err.message : "Email send failed";
              ackEmailStatus = `FAILED: ${msg.slice(0, 80)}`;
              lastError = msg;
              confirmationsFailed++;
              errors.push(`Row ${row.sheetRowIndex} email: ${msg}`);
            }
          }
        }

        // WhatsApp confirmation (MSG91 Stage 1 Text Utility Template — Student + optional Parent)
        const waStatuses: string[] = [];
        if (exam.autoSendStudentWa) {
          const waPhone = created.studentPhoneE164 || created.parentPhoneE164;
          if (!waPhone) {
            waStatuses.push("INVALID_PHONE");
          } else {
            const waResult = await sendMsg91Confirmation({
              phoneRaw: waPhone,
              studentName: created.fullName,
              hallTicketNo: created.hallTicketNo,
              examAndVenue: `${exam.title} — ${venueResolved}`,
              resourceOrInstructions:
                exam.resourceLink || "Your Hall Ticket will be sent shortly.",
              overrides: {
                confirmTemplate: exam.msg91ConfirmTemplateOverride,
                confirmNamespace: exam.msg91ConfirmNamespaceOverride,
              },
            });
            waStatuses.push(waResult.status);
            if (waResult.ok) {
              sentAt = sentAt || new Date();
              confirmationsSent++;
            } else if (waResult.status.startsWith("FAILED")) {
              confirmationsFailed++;
              lastError = [lastError, waResult.status].filter(Boolean).join(" | ");
            }
          }
        }

        if (exam.autoSendParentWa && created.parentPhoneE164) {
          if (
            exam.autoSendStudentWa &&
            created.studentPhoneE164 &&
            created.parentPhoneE164 === created.studentPhoneE164
          ) {
            waStatuses.push("PARENT: SAME_AS_STUDENT");
          } else {
            const parentWaResult = await sendMsg91Confirmation({
              phoneRaw: created.parentPhoneE164,
              studentName: created.fullName,
              hallTicketNo: created.hallTicketNo,
              examAndVenue: `${exam.title} — ${venueResolved}`,
              resourceOrInstructions:
                exam.resourceLink || "Your child's Hall Ticket will be sent shortly.",
              overrides: {
                confirmTemplate: exam.msg91ConfirmTemplateOverride,
                confirmNamespace: exam.msg91ConfirmNamespaceOverride,
              },
            });
            waStatuses.push(`PARENT: ${parentWaResult.status}`);
            if (parentWaResult.ok) {
              sentAt = sentAt || new Date();
              confirmationsSent++;
            } else if (parentWaResult.status.startsWith("FAILED")) {
              confirmationsFailed++;
              lastError = [lastError, parentWaResult.status].filter(Boolean).join(" | ");
            }
          }
        }

        if (waStatuses.length > 0) {
          ackWaStatus = waStatuses.join(" | ");
        }

        await prisma.studentRegistration.update({
          where: { id: created.id },
          data: {
            ackEmailStatus,
            ackWaStatus,
            ackSentAt: sentAt,
            lastError,
          },
        });
      }

      sheetUpdates.push({
        sheetRowIndex: row.sheetRowIndex,
        values: {
          "Hall Ticket No": created.hallTicketNo ?? "",
          "Ack Email Status": ackEmailStatus,
          "Ack WA Status": ackWaStatus,
        },
      });
    }

    if (sheetUpdates.length > 0) {
      await updateSheetTrackingCells(
        exam.spreadsheetId,
        exam.sheetTabName || "Form Responses 1",
        sheetUpdates
      );
    }

    await prisma.exam.update({
      where: { id: exam.id },
      data: {
        lastSyncedAt: new Date(),
        lastSyncStatus: "OK",
        lastSyncError: errors.length > 0 ? errors.slice(0, 3).join("; ") : null,
      },
    });

    return {
      examId: exam.id,
      examTitle: exam.title,
      totalSheetRows: rows.length,
      newValidCount,
      duplicateCount,
      confirmationsSent,
      confirmationsFailed,
      errors,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await prisma.exam.update({
      where: { id: exam.id },
      data: {
        lastSyncedAt: new Date(),
        lastSyncStatus: "ERROR",
        lastSyncError: message.slice(0, 500),
      },
    });
    throw err;
  }
}
