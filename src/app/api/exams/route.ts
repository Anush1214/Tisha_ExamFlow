import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "@/lib/auth";
import { extractSpreadsheetId } from "@/lib/google-sheets";
import { slugify } from "@/lib/utils";
import {
  DEFAULT_CONFIRM_EMAIL_BODY,
  DEFAULT_CONFIRM_EMAIL_SUBJECT,
  DEFAULT_HALL_TICKET_EMAIL_BODY,
  DEFAULT_HALL_TICKET_EMAIL_SUBJECT,
  DEFAULT_WA_CONFIRM_PREVIEW,
  DEFAULT_WA_HALL_TICKET_PREVIEW,
} from "@/lib/email-defaults";
import { DEFAULT_HTML_TEMPLATE, DEFAULT_TEMPLATE_FIELDS } from "@/lib/template-defaults";

const createExamSchema = z.object({
  title: z.string().trim().min(3, "Exam title is required.").max(180),
  campus: z.string().trim().min(2, "Campus is required.").max(180),
  examDate: z.string().optional().nullable(),
  reportingTime: z.string().max(80).optional().nullable(),
  venueDefault: z.string().max(400).optional().nullable(),
  resourceLink: z.string().max(500).optional().nullable(),
  helpline: z.string().max(200).optional().nullable(),
  gatePin: z
    .string()
    .regex(/^\d{4}$/, "Gate PIN must be exactly 4 digits.")
    .default("1234"),
  enforceExamDayOnly: z.boolean().default(true),
  googleFormUrl: z.string().max(500).optional().nullable(),
  googleSheetUrl: z.string().max(500).optional().nullable(),
  spreadsheetId: z.string().max(120).optional().nullable(),
  sheetTabName: z.string().min(1).default("Form Responses 1"),
  emailAccountId: z.string().optional().nullable(),
  columnMappingJson: z.record(z.string(), z.string().optional()).optional(),
  regFormatPattern: z.string().min(3).default("DISHA26-{CENTRE_CODE}-{CLASS_CODE}{SEQ:4}"),
  codeLookupsJson: z
    .object({
      prefix: z.string().optional(),
      year: z.string().optional(),
      centres: z.array(
        z.object({
          matchValue: z.string(),
          code: z.string(),
          venue: z.string().optional(),
        })
      ),
      classes: z.array(
        z.object({
          matchValue: z.string(),
          code: z.string(),
        })
      ),
    })
    .optional(),
  hallTicketFormat: z.enum(["PDF", "IMAGE"]).default("PDF"),
  includeQrCode: z.boolean().default(true),
  autoSendConfirmation: z.boolean().default(true),
  autoSendEmail: z.boolean().default(true),
  autoSendStudentWa: z.boolean().default(true),
  autoSendParentWa: z.boolean().default(false),
  confirmEmailSubject: z.string().optional().nullable(),
  confirmEmailBody: z.string().optional().nullable(),
  hallTicketEmailSubject: z.string().optional().nullable(),
  hallTicketEmailBody: z.string().optional().nullable(),
  msg91ConfirmTemplateOverride: z.string().optional().nullable(),
  msg91ConfirmNamespaceOverride: z.string().optional().nullable(),
  msg91ConfirmPreviewText: z.string().optional().nullable(),
  msg91HallTicketTemplateOverride: z.string().optional().nullable(),
  msg91HallTicketNamespaceOverride: z.string().optional().nullable(),
  msg91HallTicketPreviewText: z.string().optional().nullable(),
  status: z.enum(["DRAFT", "ACTIVE", "COMPLETED", "ARCHIVED"]).default("ACTIVE"),
});

export async function GET() {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const exams = await prisma.exam.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        emailAccount: {
          select: { id: true, label: true, fromEmail: true },
        },
        _count: {
          select: { registrations: true },
        },
      },
    });
    return NextResponse.json({ exams });
  } catch (error) {
    console.error("[api/exams GET]", error);
    return NextResponse.json(
      { error: "Unable to load exams. Verify DATABASE_URL." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body: unknown = await request.json().catch(() => null);
    const parsed = createExamSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid exam configuration." },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const baseSlug = slugify(input.title) || `exam-${Date.now()}`;
    const existingSlug = await prisma.exam.findUnique({ where: { slug: baseSlug } });
    const slug = existingSlug ? `${baseSlug}-${String(Date.now()).slice(-4)}` : baseSlug;

    const spreadsheetId =
      input.spreadsheetId ||
      (input.googleSheetUrl ? extractSpreadsheetId(input.googleSheetUrl) : null);

    const exam = await prisma.exam.create({
      data: {
        slug,
        title: input.title,
        campus: input.campus,
        examDate: input.examDate ? new Date(input.examDate) : null,
        reportingTime: input.reportingTime || null,
        venueDefault: input.venueDefault || null,
        resourceLink: input.resourceLink || null,
        helpline: input.helpline || null,
        gatePin: input.gatePin,
        enforceExamDayOnly: input.enforceExamDayOnly,
        googleFormUrl: input.googleFormUrl || null,
        googleSheetUrl: input.googleSheetUrl || null,
        spreadsheetId,
        sheetTabName: input.sheetTabName || "Form Responses 1",
        emailAccountId: input.emailAccountId || null,
        columnMappingJson: (input.columnMappingJson ?? {}) as Prisma.InputJsonValue,
        regFormatPattern: input.regFormatPattern,
        codeLookupsJson: (input.codeLookupsJson ?? {
          prefix: "EXAM",
          year: String(new Date().getFullYear()).slice(-2),
          centres: [],
          classes: [],
        }) as unknown as Prisma.InputJsonValue,
        templateMode: "PDF_OVERLAY",
        hallTicketFormat: input.hallTicketFormat,
        includeQrCode: input.includeQrCode,
        templateFieldsJson: DEFAULT_TEMPLATE_FIELDS as unknown as Prisma.InputJsonValue,
        htmlTemplate: DEFAULT_HTML_TEMPLATE,
        autoSendConfirmation: input.autoSendConfirmation,
        autoSendEmail: input.autoSendEmail,
        autoSendStudentWa: input.autoSendStudentWa,
        autoSendParentWa: input.autoSendParentWa,
        confirmEmailSubject: input.confirmEmailSubject || DEFAULT_CONFIRM_EMAIL_SUBJECT,
        confirmEmailBody: input.confirmEmailBody || DEFAULT_CONFIRM_EMAIL_BODY,
        hallTicketEmailSubject:
          input.hallTicketEmailSubject || DEFAULT_HALL_TICKET_EMAIL_SUBJECT,
        hallTicketEmailBody:
          input.hallTicketEmailBody || DEFAULT_HALL_TICKET_EMAIL_BODY,
        msg91ConfirmTemplateOverride: input.msg91ConfirmTemplateOverride || null,
        msg91ConfirmNamespaceOverride: input.msg91ConfirmNamespaceOverride || null,
        msg91ConfirmPreviewText:
          input.msg91ConfirmPreviewText || DEFAULT_WA_CONFIRM_PREVIEW,
        msg91HallTicketTemplateOverride: input.msg91HallTicketTemplateOverride || null,
        msg91HallTicketNamespaceOverride: input.msg91HallTicketNamespaceOverride || null,
        msg91HallTicketPreviewText:
          input.msg91HallTicketPreviewText || DEFAULT_WA_HALL_TICKET_PREVIEW,
        status: input.status,
      },
    });

    return NextResponse.json({ exam }, { status: 201 });
  } catch (error) {
    console.error("[api/exams POST]", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to create exam." },
      { status: 500 }
    );
  }
}
