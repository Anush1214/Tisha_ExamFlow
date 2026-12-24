import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "@/lib/auth";
import { extractSpreadsheetId } from "@/lib/google-sheets";

const patchSchema = z.object({
  title: z.string().trim().min(3).max(180).optional(),
  campus: z.string().trim().min(2).max(180).optional(),
  examDate: z.string().nullable().optional(),
  reportingTime: z.string().nullable().optional(),
  venueDefault: z.string().nullable().optional(),
  resourceLink: z.string().nullable().optional(),
  helpline: z.string().nullable().optional(),
  gatePin: z.string().regex(/^\d{4}$/).optional(),
  enforceExamDayOnly: z.boolean().optional(),
  googleFormUrl: z.string().nullable().optional(),
  googleSheetUrl: z.string().nullable().optional(),
  sheetTabName: z.string().optional(),
  emailAccountId: z.string().nullable().optional(),
  columnMappingJson: z.record(z.string(), z.string().optional()).optional(),
  regFormatPattern: z.string().optional(),
  codeLookupsJson: z.unknown().optional(),
  templateMode: z.enum(["PDF_OVERLAY", "HTML"]).optional(),
  hallTicketFormat: z.enum(["PDF", "IMAGE"]).optional(),
  includeQrCode: z.boolean().optional(),
  templateAssetUrl: z.string().nullable().optional(),
  templateFieldsJson: z.unknown().optional(),
  htmlTemplate: z.string().nullable().optional(),
  autoSendConfirmation: z.boolean().optional(),
  autoSendEmail: z.boolean().optional(),
  autoSendStudentWa: z.boolean().optional(),
  autoSendParentWa: z.boolean().optional(),
  confirmEmailSubject: z.string().nullable().optional(),
  confirmEmailBody: z.string().nullable().optional(),
  hallTicketEmailSubject: z.string().nullable().optional(),
  hallTicketEmailBody: z.string().nullable().optional(),
  msg91ConfirmTemplateOverride: z.string().nullable().optional(),
  msg91ConfirmNamespaceOverride: z.string().nullable().optional(),
  msg91ConfirmPreviewText: z.string().nullable().optional(),
  msg91HallTicketTemplateOverride: z.string().nullable().optional(),
  msg91HallTicketNamespaceOverride: z.string().nullable().optional(),
  msg91HallTicketPreviewText: z.string().nullable().optional(),
  status: z.enum(["DRAFT", "ACTIVE", "COMPLETED", "ARCHIVED"]).optional(),
});

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const exam = await prisma.exam.findUnique({
      where: { id },
      include: {
        emailAccount: {
          select: { id: true, label: true, fromEmail: true, fromName: true },
        },
        _count: { select: { registrations: true } },
      },
    });
    if (!exam) {
      return NextResponse.json({ error: "Exam not found." }, { status: 404 });
    }
    return NextResponse.json({ exam });
  } catch (error) {
    console.error("[api/exams/[id] GET]", error);
    return NextResponse.json({ error: "Failed to load exam." }, { status: 500 });
  }
}

export async function PATCH(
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
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid exam update." },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const data: Prisma.ExamUpdateInput = {};

    if (input.title !== undefined) data.title = input.title;
    if (input.campus !== undefined) data.campus = input.campus;
    if (input.examDate !== undefined) {
      data.examDate = input.examDate ? new Date(input.examDate) : null;
    }
    if (input.reportingTime !== undefined) data.reportingTime = input.reportingTime;
    if (input.venueDefault !== undefined) data.venueDefault = input.venueDefault;
    if (input.resourceLink !== undefined) data.resourceLink = input.resourceLink;
    if (input.helpline !== undefined) data.helpline = input.helpline;
    if (input.gatePin !== undefined) data.gatePin = input.gatePin;
    if (input.enforceExamDayOnly !== undefined) {
      data.enforceExamDayOnly = input.enforceExamDayOnly;
    }
    if (input.googleFormUrl !== undefined) data.googleFormUrl = input.googleFormUrl;
    if (input.googleSheetUrl !== undefined) {
      data.googleSheetUrl = input.googleSheetUrl;
      data.spreadsheetId = input.googleSheetUrl
        ? extractSpreadsheetId(input.googleSheetUrl)
        : null;
    }
    if (input.sheetTabName !== undefined) data.sheetTabName = input.sheetTabName;
    if (input.emailAccountId !== undefined) {
      data.emailAccount = input.emailAccountId
        ? { connect: { id: input.emailAccountId } }
        : { disconnect: true };
    }
    if (input.columnMappingJson !== undefined) {
      data.columnMappingJson = input.columnMappingJson as Prisma.InputJsonValue;
    }
    if (input.regFormatPattern !== undefined) data.regFormatPattern = input.regFormatPattern;
    if (input.codeLookupsJson !== undefined) {
      data.codeLookupsJson = input.codeLookupsJson as Prisma.InputJsonValue;
    }
    if (input.templateMode !== undefined) data.templateMode = input.templateMode;
    if (input.hallTicketFormat !== undefined) {
      data.hallTicketFormat = input.hallTicketFormat;
    }
    if (input.includeQrCode !== undefined) data.includeQrCode = input.includeQrCode;
    if (input.templateAssetUrl !== undefined) {
      data.templateAssetUrl = input.templateAssetUrl;
    }
    if (input.templateFieldsJson !== undefined) {
      data.templateFieldsJson = input.templateFieldsJson as Prisma.InputJsonValue;
    }
    if (input.htmlTemplate !== undefined) data.htmlTemplate = input.htmlTemplate;
    if (input.autoSendConfirmation !== undefined) {
      data.autoSendConfirmation = input.autoSendConfirmation;
    }
    if (input.autoSendEmail !== undefined) data.autoSendEmail = input.autoSendEmail;
    if (input.autoSendStudentWa !== undefined) {
      data.autoSendStudentWa = input.autoSendStudentWa;
    }
    if (input.autoSendParentWa !== undefined) {
      data.autoSendParentWa = input.autoSendParentWa;
    }
    if (input.confirmEmailSubject !== undefined) {
      data.confirmEmailSubject = input.confirmEmailSubject;
    }
    if (input.confirmEmailBody !== undefined) {
      data.confirmEmailBody = input.confirmEmailBody;
    }
    if (input.hallTicketEmailSubject !== undefined) {
      data.hallTicketEmailSubject = input.hallTicketEmailSubject;
    }
    if (input.hallTicketEmailBody !== undefined) {
      data.hallTicketEmailBody = input.hallTicketEmailBody;
    }
    if (input.msg91ConfirmTemplateOverride !== undefined) {
      data.msg91ConfirmTemplateOverride = input.msg91ConfirmTemplateOverride;
    }
    if (input.msg91ConfirmNamespaceOverride !== undefined) {
      data.msg91ConfirmNamespaceOverride = input.msg91ConfirmNamespaceOverride;
    }
    if (input.msg91ConfirmPreviewText !== undefined) {
      data.msg91ConfirmPreviewText = input.msg91ConfirmPreviewText;
    }
    if (input.msg91HallTicketTemplateOverride !== undefined) {
      data.msg91HallTicketTemplateOverride = input.msg91HallTicketTemplateOverride;
    }
    if (input.msg91HallTicketNamespaceOverride !== undefined) {
      data.msg91HallTicketNamespaceOverride = input.msg91HallTicketNamespaceOverride;
    }
    if (input.msg91HallTicketPreviewText !== undefined) {
      data.msg91HallTicketPreviewText = input.msg91HallTicketPreviewText;
    }
    if (input.status !== undefined) data.status = input.status;

    const updated = await prisma.exam.update({ where: { id }, data });
    return NextResponse.json({ exam: updated });
  } catch (error) {
    console.error("[api/exams/[id] PATCH]", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update exam." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    await prisma.exam.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[api/exams/[id] DELETE]", error);
    return NextResponse.json({ error: "Failed to delete exam." }, { status: 500 });
  }
}
