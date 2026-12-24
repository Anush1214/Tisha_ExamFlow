import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  DEFAULT_REPORT_EMAIL_BODY,
  DEFAULT_REPORT_EMAIL_SUBJECT,
  renderMarksReportMedia,
  type StudentMarksData,
} from "@/lib/marks-report";
import { sendEmailViaAccount, renderMergeTags, wrapTrishaEmailHtml, escapeHtml } from "@/lib/email";
import { sendMsg91HallTicket } from "@/lib/msg91";
import { uploadHallTicketMedia, verifyPublicMediaUrl } from "@/lib/supabase";
import type { TemplateFieldConfig } from "@/lib/template-defaults";

const dispatchSchema = z.object({
  registrationIds: z.array(z.string()).optional(),
  dryRunRegistrationId: z.string().optional(),
  channels: z.object({
    email: z.boolean().default(true),
    studentWa: z.boolean().default(true),
    parentWa: z.boolean().default(false),
    forceResend: z.boolean().optional(),
  }),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const body: unknown = await request.json().catch(() => null);
    const parsed = dispatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid dispatch payload." },
        { status: 400 }
      );
    }

    const [exam, settings] = await Promise.all([
      prisma.exam.findUnique({
        where: { id },
        include: { emailAccount: true },
      }),
      prisma.institutionSettings.findUnique({
        where: { id: "default" },
        select: { name: true, address: true },
      }),
    ]);

    if (!exam) {
      return NextResponse.json({ error: "Exam not found." }, { status: 404 });
    }

    // STRICT SAFETY GATE: Only VERIFIED matched rows with marksJson are ever eligible.
    const whereClause = parsed.data.dryRunRegistrationId
      ? {
          id: parsed.data.dryRunRegistrationId,
          examId: id,
          isDuplicate: false,
          marksMatchStatus: "VERIFIED",
        }
      : {
          examId: id,
          isDuplicate: false,
          marksMatchStatus: "VERIFIED",
          ...(parsed.data.registrationIds?.length
            ? { id: { in: parsed.data.registrationIds } }
            : {}),
        };

    const targets = await prisma.studentRegistration.findMany({
      where: whereClause,
      orderBy: { sheetRowIndex: "asc" },
    });

    if (targets.length === 0) {
      return NextResponse.json(
        {
          error:
            "No VERIFIED marks rows found. Import marks and resolve any mismatch/duplicate warnings before sending.",
        },
        { status: 400 }
      );
    }

    const { email: wantEmail, studentWa: wantStudentWa, parentWa: wantParentWa, forceResend } =
      parsed.data.channels;

    const results: Array<{
      hallTicketNo: string;
      studentName: string;
      emailResult: string;
      studentWaResult: string;
      parentWaResult: string;
      reportPublicUrl: string;
    }> = [];

    for (const reg of targets) {
      if (!reg.hallTicketNo || !reg.marksJson) continue;
      const marks = reg.marksJson as unknown as StudentMarksData;

      // Double-check identity integrity right before rendering
      if (reg.marksMatchStatus !== "VERIFIED") {
        continue;
      }

      const media = await renderMarksReportMedia({
        outputFormat: exam.reportFormat,
        includeQrCode: exam.reportIncludeQrCode,
        templateAssetUrl: exam.reportTemplateAssetUrl,
        fields: (exam.reportTemplateFieldsJson ?? null) as TemplateFieldConfig[] | null,
        data: {
          examId: exam.id,
          examTitle: exam.title,
          campus: exam.campus,
          examDate: exam.examDate,
          hallTicketNo: reg.hallTicketNo,
          studentName: reg.fullName,
          classOrCategory: reg.classOrCategoryRaw,
          schoolOrCollege: reg.schoolOrCollege,
          centre: reg.centreRaw,
          helpline: exam.helpline,
          institutionName: settings?.name,
          institutionAddress: settings?.address,
          marks,
        },
      });

      const uploaded = await uploadHallTicketMedia({
        examSlug: `${exam.slug}-reports`,
        hallTicketNo: reg.hallTicketNo,
        buffer: media.buffer,
        outputFormat: exam.reportFormat,
      });

      const expectedMime: "application/pdf" | "image/png" =
        exam.reportFormat === "IMAGE" ? "image/png" : "application/pdf";
      const verified = await verifyPublicMediaUrl(uploaded.publicUrl, expectedMime);
      if (!verified.ok) {
        throw new Error(`Report media verification failed for ${reg.hallTicketNo}: ${verified.error || "Invalid media"}`);
      }

      let emailResult = "SKIPPED";
      if (wantEmail && reg.email && (forceResend || reg.reportEmailStatus !== "SENT")) {
        if (!exam.emailAccount) {
          emailResult = "FAILED: No email account assigned";
        } else {
          try {
            const tags = {
              student_name: reg.fullName,
              hall_ticket_no: reg.hallTicketNo,
              exam_title: exam.title,
              total_marks: marks.maxTotal ? `${marks.total} / ${marks.maxTotal}` : marks.total,
              percentage: marks.percentage || "—",
              grade: marks.grade || "—",
              rank: marks.rank || "—",
            };
            const subject = renderMergeTags(
              exam.reportEmailSubject || DEFAULT_REPORT_EMAIL_SUBJECT,
              tags
            );
            const rawBody = renderMergeTags(
              exam.reportEmailBody || DEFAULT_REPORT_EMAIL_BODY,
              tags
            );
            const bodyHtml = rawBody
              .split(/\n{2,}/)
              .map((p) => `<p style="margin:0 0 12px;">${escapeHtml(p).replace(/\n/g, "<br/>")}</p>`)
              .join("");

            await sendEmailViaAccount(exam.emailAccount, {
              to: reg.email,
              subject,
              html: wrapTrishaEmailHtml({
                title: `Marks Report: ${exam.title}`,
                bodyHtml,
                helpline: exam.helpline || undefined,
              }),
              attachments: [
                {
                  filename: `${reg.hallTicketNo}-Marks-Report.${media.extension}`,
                  content: media.buffer,
                  contentType: media.contentType,
                },
              ],
            });
            emailResult = "SENT";
          } catch (e) {
            emailResult = `FAILED: ${e instanceof Error ? e.message : "Email error"}`;
          }
        }
      }

      let studentWaResult = "SKIPPED";
      if (wantStudentWa && reg.studentPhoneE164 && (forceResend || reg.reportStudentWaStatus !== "SUBMITTED")) {
        const res = await sendMsg91HallTicket({
          phoneRaw: reg.studentPhoneE164,
          studentName: reg.fullName,
          hallTicketNo: reg.hallTicketNo,
          examAndVenue: marks.maxTotal
            ? `Score: ${marks.total}/${marks.maxTotal} (${marks.percentage || ""})`
            : `Score: ${marks.total}`,
          reportingAndInstructions: `Grade: ${marks.grade || "—"} | Rank: ${marks.rank || "—"}`,
          pdfPublicUrl: uploaded.publicUrl,
          outputFormat: exam.reportFormat,
          overrides: {
            hallTicketTemplate: exam.msg91ReportTemplateOverride || undefined,
            hallTicketNamespace: exam.msg91ReportNamespaceOverride || undefined,
          },
        });
        studentWaResult = res.status;
      }

      let parentWaResult = "SKIPPED";
      if (wantParentWa && reg.parentPhoneE164) {
        if (reg.parentPhoneE164 === reg.studentPhoneE164) {
          parentWaResult = "SAME_AS_STUDENT";
        } else if (forceResend || reg.reportParentWaStatus !== "SUBMITTED") {
          const res = await sendMsg91HallTicket({
            phoneRaw: reg.parentPhoneE164,
            studentName: reg.fullName,
            hallTicketNo: reg.hallTicketNo,
            examAndVenue: marks.maxTotal
              ? `Score: ${marks.total}/${marks.maxTotal} (${marks.percentage || ""})`
              : `Score: ${marks.total}`,
            reportingAndInstructions: `Grade: ${marks.grade || "—"} | Rank: ${marks.rank || "—"}`,
            pdfPublicUrl: uploaded.publicUrl,
            outputFormat: exam.reportFormat,
            overrides: {
              hallTicketTemplate: exam.msg91ReportTemplateOverride || undefined,
              hallTicketNamespace: exam.msg91ReportNamespaceOverride || undefined,
            },
          });
          parentWaResult = res.status;
        }
      }

      await prisma.studentRegistration.update({
        where: { id: reg.id },
        data: {
          reportStoragePath: uploaded.storagePath,
          reportPublicUrl: uploaded.publicUrl,
          ...(emailResult !== "SKIPPED" ? { reportEmailStatus: emailResult } : {}),
          ...(studentWaResult !== "SKIPPED" ? { reportStudentWaStatus: studentWaResult } : {}),
          ...(parentWaResult !== "SKIPPED" ? { reportParentWaStatus: parentWaResult } : {}),
          reportSentAt: new Date(),
        },
      });

      results.push({
        hallTicketNo: reg.hallTicketNo,
        studentName: reg.fullName,
        emailResult,
        studentWaResult,
        parentWaResult,
        reportPublicUrl: uploaded.publicUrl,
      });
    }

    return NextResponse.json({ ok: true, count: results.length, results });
  } catch (error) {
    console.error("[reports/dispatch POST]", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Report dispatch failed." },
      { status: 500 }
    );
  }
}
