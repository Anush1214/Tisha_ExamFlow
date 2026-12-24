import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  renderHallTicketMedia,
  type TemplateFieldConfig,
} from "@/lib/pdf-generator";
import {
  isSupabaseStorageConfigured,
  uploadHallTicketMedia,
  verifyPublicMediaUrl,
} from "@/lib/supabase";
import {
  renderMergeTags,
  sendEmailViaAccount,
  wrapTrishaEmailHtml,
} from "@/lib/email";
import {
  DEFAULT_HALL_TICKET_EMAIL_BODY,
  DEFAULT_HALL_TICKET_EMAIL_SUBJECT,
} from "@/lib/email-defaults";
import { sendMsg91HallTicket } from "@/lib/msg91";
import { updateSheetTrackingCells } from "@/lib/google-sheets";
import { formatIST } from "@/lib/utils";

export interface DispatchChannels {
  email: boolean;
  studentWa: boolean;
  parentWa: boolean;
  forceResend?: boolean;
}

const BATCH_SIZE = 5;
const THROTTLE_MS = 1000;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Computes exact preview counts before creating a Hall Ticket dispatch job
 * (used by the confirmation modal inside `/exams/[id]/dispatch`).
 */
export async function estimateDispatchCounts(params: {
  examId: string;
  target: "PENDING" | "FAILED" | "SELECTED";
  selectedIds?: string[];
  channels: DispatchChannels;
}) {
  const where: Prisma.StudentRegistrationWhereInput = {
    examId: params.examId,
    isDuplicate: false,
    hallTicketNo: { not: null },
  };

  if (params.target === "SELECTED" && params.selectedIds?.length) {
    where.id = { in: params.selectedIds };
  } else if (params.target === "FAILED") {
    where.OR = [
      { htEmailStatus: { startsWith: "FAILED" } },
      { htStudentWaStatus: { startsWith: "FAILED" } },
      { htParentWaStatus: { startsWith: "FAILED" } },
    ];
  } else if (params.target === "PENDING") {
    where.OR = [
      { htEmailStatus: null },
      { htStudentWaStatus: null },
      { htParentWaStatus: null },
      { htEmailStatus: "PENDING" },
      { htStudentWaStatus: "PENDING" },
      { htParentWaStatus: "PENDING" },
    ];
  }

  const rows = await prisma.studentRegistration.findMany({
    where,
    select: {
      id: true,
      email: true,
      studentPhoneE164: true,
      parentPhoneE164: true,
      htEmailStatus: true,
      htStudentWaStatus: true,
      htParentWaStatus: true,
    },
  });

  let emailCount = 0;
  let studentWaCount = 0;
  let parentWaCount = 0;
  let skippedSameParent = 0;

  for (const r of rows) {
    if (
      params.channels.email &&
      r.email &&
      (params.channels.forceResend || r.htEmailStatus !== "SENT")
    ) {
      emailCount++;
    }
    if (
      params.channels.studentWa &&
      r.studentPhoneE164 &&
      (params.channels.forceResend ||
        (r.htStudentWaStatus !== "SUBMITTED" && r.htStudentWaStatus !== "SENT"))
    ) {
      studentWaCount++;
    }
    if (params.channels.parentWa && r.parentPhoneE164) {
      if (r.studentPhoneE164 && r.parentPhoneE164 === r.studentPhoneE164) {
        skippedSameParent++;
      } else if (
        params.channels.forceResend ||
        (r.htParentWaStatus !== "SUBMITTED" && r.htParentWaStatus !== "SENT")
      ) {
        parentWaCount++;
      }
    }
  }

  return {
    totalStudents: rows.length,
    emailCount,
    studentWaCount,
    parentWaCount,
    skippedSameParent,
    registrationIds: rows.map((r) => r.id),
  };
}

/**
 * Creates a persistent `DispatchJob` and its `DispatchItem` queue rows.
 */
export async function createHallTicketDispatchJob(params: {
  examId: string;
  target: "PENDING" | "FAILED" | "SELECTED";
  selectedIds?: string[];
  channels: DispatchChannels;
}) {
  const estimate = await estimateDispatchCounts(params);
  if (estimate.registrationIds.length === 0) {
    throw new Error("No eligible student registrations match the selected target filter.");
  }

  const job = await prisma.dispatchJob.create({
    data: {
      examId: params.examId,
      type: "HALL_TICKET",
      channelsJson: params.channels as unknown as Prisma.InputJsonValue,
      totalCount: estimate.registrationIds.length,
      status: "QUEUED",
      items: {
        create: estimate.registrationIds.map((registrationId) => ({
          registrationId,
          status: "PENDING",
        })),
      },
    },
  });

  return { job, estimate };
}

/**
 * Dispatches a single student's Hall Ticket PDF across requested channels.
 * Shared by both batch worker and "Dry Run (1 Test Student)".
 */
export async function dispatchSingleHallTicket(params: {
  examId: string;
  registrationId: string;
  channels: DispatchChannels;
}): Promise<{
  pdfPublicUrl: string | null;
  emailResult: string;
  studentWaResult: string;
  parentWaResult: string;
  anySuccess: boolean;
  anyFailure: boolean;
}> {
  const [exam, reg, settings] = await Promise.all([
    prisma.exam.findUnique({
      where: { id: params.examId },
      include: { emailAccount: true },
    }),
    prisma.studentRegistration.findUnique({
      where: { id: params.registrationId },
    }),
    prisma.institutionSettings.findUnique({
      where: { id: "default" },
      select: { name: true, address: true, logoUrl: true },
    }),
  ]);

  if (!exam || !reg || !reg.hallTicketNo) {
    throw new Error("Exam or valid registration with Hall Ticket No not found.");
  }

  const extra = (reg.extraFieldsJson ?? {}) as Record<string, string>;

  // 1. Generate personalized Hall Ticket PDF or PNG Image (honoring optional QR toggle)
  const outputFormat = exam.hallTicketFormat; // "PDF" | "IMAGE"
  const includeQrCode = exam.includeQrCode;

  const renderedMedia = await renderHallTicketMedia({
    mode: exam.templateMode,
    outputFormat,
    includeQrCode,
    templateAssetUrl: exam.templateAssetUrl,
    templateFields: (exam.templateFieldsJson ?? null) as TemplateFieldConfig[] | null,
    htmlTemplate: exam.htmlTemplate,
    data: {
      examId: exam.id,
      examTitle: exam.title,
      campus: exam.campus,
      hallTicketNo: reg.hallTicketNo,
      studentName: reg.fullName,
      email: reg.email,
      studentPhone: reg.studentPhoneE164,
      parentPhone: reg.parentPhoneE164,
      centre: reg.centreRaw || exam.campus,
      venue: reg.venueResolved || exam.venueDefault || exam.campus,
      classOrCategory: reg.classOrCategoryRaw,
      schoolOrCollege: reg.schoolOrCollege,
      examDate: exam.examDate,
      reportingTime: exam.reportingTime,
      helpline: exam.helpline,
      district: extra.district ?? extra.custom_1,
      custom_1: extra.custom_1,
      custom_2: extra.custom_2,
      institutionName: settings?.name,
      institutionAddress: settings?.address,
      institutionLogoUrl: settings?.logoUrl,
    },
  });

  // 2. Upload to Supabase Storage with explicit Content-Type (`application/pdf` or `image/png`)
  let pdfStoragePath = reg.pdfStoragePath;
  let pdfPublicUrl = reg.pdfPublicUrl;

  if (isSupabaseStorageConfigured()) {
    const uploaded = await uploadHallTicketMedia({
      examSlug: exam.slug,
      hallTicketNo: reg.hallTicketNo,
      buffer: renderedMedia.buffer,
      outputFormat,
    });
    pdfStoragePath = uploaded.storagePath;
    pdfPublicUrl = uploaded.publicUrl;
  }

  const needsWa = params.channels.studentWa || params.channels.parentWa;
  let pdfVerifiedForWa = false;
  let pdfVerifyError = "";

  if (needsWa) {
    if (!pdfPublicUrl) {
      pdfVerifyError = "Supabase Storage not configured (required for WhatsApp media delivery)";
    } else {
      const check = await verifyPublicMediaUrl(pdfPublicUrl, renderedMedia.contentType);
      pdfVerifiedForWa = check.ok;
      pdfVerifyError = check.error ?? "";
    }
  }

  let emailResult = reg.htEmailStatus ?? "SKIPPED";
  let studentWaResult = reg.htStudentWaStatus ?? "SKIPPED";
  let parentWaResult = reg.htParentWaStatus ?? "SKIPPED";
  let anySuccess = false;
  let anyFailure = false;

  // 3. Email Delivery (with PDF attached) — Idempotent guard
  if (params.channels.email) {
    if (!params.channels.forceResend && reg.htEmailStatus === "SENT") {
      emailResult = "SENT";
      anySuccess = true;
    } else if (!reg.email) {
      emailResult = "NO_EMAIL";
    } else if (!exam.emailAccount) {
      emailResult = "FAILED: No SMTP account linked";
      anyFailure = true;
    } else {
      try {
        const mergeValues = {
          student_name: reg.fullName,
          hall_ticket_no: reg.hallTicketNo,
          exam_title: exam.title,
          exam_date: formatIST(exam.examDate),
          reporting_time: exam.reportingTime || "09:00 AM",
          venue: reg.venueResolved || exam.venueDefault || exam.campus,
          centre: reg.centreRaw || exam.campus,
          download_url: pdfPublicUrl || "#",
        };
        const subject = renderMergeTags(
          exam.hallTicketEmailSubject || DEFAULT_HALL_TICKET_EMAIL_SUBJECT,
          mergeValues
        );
        const bodyHtml = renderMergeTags(
          exam.hallTicketEmailBody || DEFAULT_HALL_TICKET_EMAIL_BODY,
          mergeValues
        );
        const html = wrapTrishaEmailHtml({
          title: `Hall Ticket: ${exam.title}`,
          bodyHtml,
          helpline: exam.helpline || undefined,
        });

        await sendEmailViaAccount(exam.emailAccount, {
          to: reg.email,
          subject,
          html,
          attachments: [
            {
              filename: `${reg.hallTicketNo.replace(/[^a-zA-Z0-9-_]/g, "_")}.${renderedMedia.extension}`,
              content: renderedMedia.buffer,
              contentType: renderedMedia.contentType,
            },
          ],
        });
        emailResult = "SENT";
        anySuccess = true;
      } catch (err) {
        emailResult = `FAILED: ${err instanceof Error ? err.message.slice(0, 80) : "SMTP error"}`;
        anyFailure = true;
      }
    }
  }

  const examAndVenue = `${exam.title} — ${reg.venueResolved || exam.venueDefault || exam.campus}`;
  const reportingLine = `${formatIST(exam.examDate)} • Report by ${exam.reportingTime || "09:00 AM"}. Carry printed PDF & photo ID.`;

  // 4. Student WhatsApp (MSG91 Media Document Utility Template)
  if (params.channels.studentWa) {
    if (
      !params.channels.forceResend &&
      (reg.htStudentWaStatus === "SUBMITTED" || reg.htStudentWaStatus === "SENT")
    ) {
      studentWaResult = reg.htStudentWaStatus;
      anySuccess = true;
    } else if (!reg.studentPhoneE164) {
      studentWaResult = "INVALID_PHONE";
    } else if (!pdfVerifiedForWa || !pdfPublicUrl) {
      studentWaResult = `FAILED: ${pdfVerifyError.slice(0, 90)}`;
      anyFailure = true;
    } else {
      const res = await sendMsg91HallTicket({
        phoneRaw: reg.studentPhoneE164,
        studentName: reg.fullName,
        hallTicketNo: reg.hallTicketNo,
        examAndVenue,
        reportingAndInstructions: reportingLine,
        pdfPublicUrl,
        outputFormat,
        overrides: {
          hallTicketTemplate: exam.msg91HallTicketTemplateOverride,
          hallTicketNamespace: exam.msg91HallTicketNamespaceOverride,
        },
      });
      studentWaResult = res.status;
      if (res.ok) anySuccess = true;
      else if (res.status.startsWith("FAILED")) anyFailure = true;
    }
  }

  // 5. Parent WhatsApp — Sibling / Same-as-Student safety check
  if (params.channels.parentWa) {
    if (!reg.parentPhoneE164) {
      parentWaResult = "NO_PARENT_PHONE";
    } else if (reg.studentPhoneE164 && reg.parentPhoneE164 === reg.studentPhoneE164) {
      parentWaResult = "SAME_AS_STUDENT";
    } else if (
      !params.channels.forceResend &&
      (reg.htParentWaStatus === "SUBMITTED" || reg.htParentWaStatus === "SENT")
    ) {
      parentWaResult = reg.htParentWaStatus;
      anySuccess = true;
    } else if (!pdfVerifiedForWa || !pdfPublicUrl) {
      parentWaResult = `FAILED: ${pdfVerifyError.slice(0, 90)}`;
      anyFailure = true;
    } else {
      const res = await sendMsg91HallTicket({
        phoneRaw: reg.parentPhoneE164,
        studentName: reg.fullName,
        hallTicketNo: reg.hallTicketNo,
        examAndVenue,
        reportingAndInstructions: reportingLine,
        pdfPublicUrl,
        outputFormat,
        overrides: {
          hallTicketTemplate: exam.msg91HallTicketTemplateOverride,
          hallTicketNamespace: exam.msg91HallTicketNamespaceOverride,
        },
      });
      parentWaResult = res.status;
      if (res.ok) anySuccess = true;
      else if (res.status.startsWith("FAILED")) anyFailure = true;
    }
  }

  const lastError =
    [emailResult, studentWaResult, parentWaResult]
      .filter((s) => s.startsWith("FAILED"))
      .join(" | ") || null;

  await prisma.studentRegistration.update({
    where: { id: reg.id },
    data: {
      pdfStoragePath,
      pdfPublicUrl,
      htEmailStatus: emailResult,
      htStudentWaStatus: studentWaResult,
      htParentWaStatus: parentWaResult,
      htSentAt: anySuccess ? new Date() : reg.htSentAt,
      lastError,
    },
  });

  // Immediately write results back to Google Sheet
  if (exam.spreadsheetId) {
    try {
      await updateSheetTrackingCells(
        exam.spreadsheetId,
        exam.sheetTabName || "Form Responses 1",
        [
          {
            sheetRowIndex: reg.sheetRowIndex,
            values: {
              "Hall Ticket URL": pdfPublicUrl ?? "",
              "HT Email Status": emailResult,
              "HT Student WA Status": studentWaResult,
              "HT Parent WA Status": parentWaResult,
            },
          },
        ]
      );
    } catch (sheetErr) {
      console.warn("[dispatch] Sheet write-back warning:", sheetErr);
    }
  }

  return {
    pdfPublicUrl,
    emailResult,
    studentWaResult,
    parentWaResult,
    anySuccess,
    anyFailure,
  };
}

/**
 * Processes up to `BATCH_SIZE` (5) pending items from a `DispatchJob` with 1-second throttling.
 * Serverless-safe & resumable.
 */
export async function processDispatchJobBatch(jobId: string) {
  const job = await prisma.dispatchJob.findUnique({
    where: { id: jobId },
  });
  if (!job) throw new Error("Dispatch job not found.");

  if (job.status === "PAUSED" || job.status === "COMPLETED") {
    return { job, processedInBatch: 0, remaining: 0 };
  }

  await prisma.dispatchJob.update({
    where: { id: jobId },
    data: { status: "RUNNING" },
  });

  const pendingItems = await prisma.dispatchItem.findMany({
    where: { jobId, status: "PENDING" },
    orderBy: { createdAt: "asc" },
    take: BATCH_SIZE,
  });

  if (pendingItems.length === 0) {
    const finalJob = await prisma.dispatchJob.update({
      where: { id: jobId },
      data: {
        status: job.failedCount > 0 && job.successCount === 0 ? "FAILED" : "COMPLETED",
        completedAt: new Date(),
      },
    });
    return { job: finalJob, processedInBatch: 0, remaining: 0 };
  }

  const channels = (job.channelsJson ?? {
    email: true,
    studentWa: true,
    parentWa: true,
  }) as unknown as DispatchChannels;

  let batchSuccess = 0;
  let batchFailed = 0;

  for (let i = 0; i < pendingItems.length; i++) {
    const item = pendingItems[i]!;

    // Re-check pause state between items so staff can halt cleanly mid-batch
    const liveStatus = await prisma.dispatchJob.findUnique({
      where: { id: jobId },
      select: { status: true },
    });
    if (liveStatus?.status === "PAUSED") break;

    await prisma.dispatchItem.update({
      where: { id: item.id },
      data: { status: "PROCESSING", attempts: { increment: 1 } },
    });

    try {
      const outcome = await dispatchSingleHallTicket({
        examId: job.examId,
        registrationId: item.registrationId,
        channels,
      });

      const failed = outcome.anyFailure && !outcome.anySuccess;
      await prisma.dispatchItem.update({
        where: { id: item.id },
        data: {
          status: failed ? "FAILED" : "COMPLETED",
          emailResult: outcome.emailResult,
          studentWaResult: outcome.studentWaResult,
          parentWaResult: outcome.parentWaResult,
          lastError: outcome.anyFailure
            ? [outcome.emailResult, outcome.studentWaResult, outcome.parentWaResult]
                .filter((s) => s.startsWith("FAILED"))
                .join(" | ")
            : null,
          processedAt: new Date(),
        },
      });

      if (failed) batchFailed++;
      else batchSuccess++;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      await prisma.dispatchItem.update({
        where: { id: item.id },
        data: {
          status: "FAILED",
          lastError: msg.slice(0, 400),
          processedAt: new Date(),
        },
      });
      batchFailed++;
    }

    if (i < pendingItems.length - 1) {
      await sleep(THROTTLE_MS);
    }
  }

  const remaining = await prisma.dispatchItem.count({
    where: { jobId, status: "PENDING" },
  });
  const currentJob = await prisma.dispatchJob.findUnique({
    where: { id: jobId },
    select: { status: true },
  });

  const updatedJob = await prisma.dispatchJob.update({
    where: { id: jobId },
    data: {
      processedCount: { increment: batchSuccess + batchFailed },
      successCount: { increment: batchSuccess },
      failedCount: { increment: batchFailed },
      status:
        currentJob?.status === "PAUSED"
          ? "PAUSED"
          : remaining === 0
          ? "COMPLETED"
          : "RUNNING",
      completedAt: remaining === 0 ? new Date() : null,
    },
  });

  return {
    job: updatedJob,
    processedInBatch: batchSuccess + batchFailed,
    remaining,
  };
}
