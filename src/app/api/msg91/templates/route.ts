import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { decryptSecret } from "@/lib/crypto";
import { renderHallTicketMedia } from "@/lib/pdf-generator";
import { isSupabaseStorageConfigured, uploadHallTicketMedia } from "@/lib/supabase";

const MSG91_CREATE_TEMPLATE_URL =
  "https://api.msg91.com/api/v5/whatsapp/client-panel-template/";

export interface LiveMsg91Template {
  name: string;
  namespace: string;
  category: string;
  language: string;
  status: string;
  rejectionReason: string | null;
  headerFormat: "NONE" | "DOCUMENT" | "IMAGE" | "VIDEO" | "TEXT";
  variables: string[];
  bodyText: string;
}

const createTemplateSchema = z.object({
  templateName: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      /^[a-z][a-z0-9_]{2,60}$/,
      "Template name must start with a letter and contain only lowercase letters, numbers, and underscores."
    ),
  category: z.enum(["UTILITY", "MARKETING"]).default("UTILITY"),
  language: z.string().trim().min(2).max(12).default("en"),
  headerFormat: z.enum(["NONE", "DOCUMENT", "IMAGE"]).default("NONE"),
  bodyText: z
    .string()
    .trim()
    .min(10, "Message body must be at least 10 characters.")
    .max(1024, "Meta limits WhatsApp template body text to 1024 characters."),
  footerText: z.string().trim().max(60, "Footer max length is 60 characters.").optional(),
  exampleValues: z.array(z.string().trim().min(1)).default([]),
  sampleMediaUrl: z.string().trim().url().optional().or(z.literal("")),
});

export async function GET() {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const settings = await prisma.institutionSettings.findUnique({
      where: { id: "default" },
      select: {
        msg91AuthKeyEncrypted: true,
        msg91IntegratedNumber: true,
        defaultConfirmTemplateName: true,
        defaultHallTicketTemplateName: true,
      },
    });

    if (!settings?.msg91AuthKeyEncrypted || !settings.msg91IntegratedNumber) {
      return NextResponse.json({
        configured: false,
        templates: [],
        defaults: {
          confirmTemplateName: "",
          hallTicketTemplateName: "",
        },
      });
    }

    const authkey = decryptSecret(settings.msg91AuthKeyEncrypted);
    const num = settings.msg91IntegratedNumber.replace(/\D/g, "");

    const res = await fetch(
      `https://api.msg91.com/api/v5/whatsapp/get-template-client/${num}`,
      {
        headers: { authkey, Accept: "application/json" },
        cache: "no-store",
      }
    );

    if (!res.ok) {
      return NextResponse.json(
        { error: `MSG91 returned HTTP ${res.status} while fetching templates.` },
        { status: 502 }
      );
    }

    const json = (await res.json().catch(() => null)) as {
      data?: Array<{
        name?: string;
        namespace?: string;
        category?: string;
        languages?: Array<{
          language?: string;
          status?: string;
          rejection_reason?: string | null;
          variables?: string[];
          code?: Array<{
            type?: string;
            format?: string;
            text?: string;
          }>;
        }>;
      }>;
    } | null;

    const templates: LiveMsg91Template[] = [];

    for (const tpl of json?.data ?? []) {
      if (!tpl.name) continue;
      const lang =
        tpl.languages?.find((l) => (l.status || "").toLowerCase() === "approved") ??
        tpl.languages?.[0];
      if (!lang) continue;

      const headerBlock = lang.code?.find((c) => c.type?.toUpperCase() === "HEADER");
      const bodyBlock = lang.code?.find((c) => c.type?.toUpperCase() === "BODY");
      const fmtRaw = (headerBlock?.format || "NONE").toUpperCase();
      const headerFormat: LiveMsg91Template["headerFormat"] =
        fmtRaw === "DOCUMENT" || fmtRaw === "IMAGE" || fmtRaw === "VIDEO" || fmtRaw === "TEXT"
          ? fmtRaw
          : "NONE";

      const rejection =
        lang.rejection_reason && lang.rejection_reason.toUpperCase() !== "NONE"
          ? lang.rejection_reason
          : null;

      templates.push({
        name: tpl.name,
        namespace: tpl.namespace || "",
        category: tpl.category || "UTILITY",
        language: lang.language || "en",
        status: lang.status || "unknown",
        rejectionReason: rejection,
        headerFormat,
        variables: Array.isArray(lang.variables) ? lang.variables : [],
        bodyText: bodyBlock?.text || "",
      });
    }

    templates.sort((a, b) => a.name.localeCompare(b.name));

    return NextResponse.json({
      configured: true,
      templates,
      defaults: {
        confirmTemplateName: settings.defaultConfirmTemplateName || "",
        hallTicketTemplateName: settings.defaultHallTicketTemplateName || "",
      },
    });
  } catch (error) {
    console.error("[api/msg91/templates GET]", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load MSG91 templates." },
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
    const parsed = createTemplateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid template payload." },
        { status: 400 }
      );
    }

    const input = parsed.data;

    // Validate sequential positional variables {{1}}, {{2}}, ...
    const matches = [...input.bodyText.matchAll(/\{\{\s*(\d+)\s*\}\}/g)].map((m) =>
      Number(m[1])
    );
    const uniqueNums = Array.from(new Set(matches)).sort((a, b) => a - b);
    for (let i = 0; i < uniqueNums.length; i++) {
      if (uniqueNums[i] !== i + 1) {
        return NextResponse.json(
          {
            error: `Variables must be numbered sequentially starting from {{1}} (expected {{${i + 1}}}, found {{${uniqueNums[i]}}}).`,
          },
          { status: 400 }
        );
      }
    }

    if (uniqueNums.length > 0 && input.exampleValues.length < uniqueNums.length) {
      return NextResponse.json(
        {
          error: `Please provide sample values for all ${uniqueNums.length} variable(s) (required by Meta for approval).`,
        },
        { status: 400 }
      );
    }

    const settings = await prisma.institutionSettings.findUnique({
      where: { id: "default" },
      select: {
        msg91AuthKeyEncrypted: true,
        msg91IntegratedNumber: true,
        name: true,
        address: true,
      },
    });

    if (!settings?.msg91AuthKeyEncrypted || !settings.msg91IntegratedNumber) {
      return NextResponse.json(
        { error: "Save your MSG91 Auth Key and Integrated Number first." },
        { status: 400 }
      );
    }

    const authkey = decryptSecret(settings.msg91AuthKeyEncrypted);
    const integratedNumber = settings.msg91IntegratedNumber.replace(/\D/g, "");

    const components: Array<Record<string, unknown>> = [];

    // 1. Optional Media Header (DOCUMENT / IMAGE) — auto-generates a clean Supabase sample if none provided
    if (input.headerFormat === "DOCUMENT" || input.headerFormat === "IMAGE") {
      let sampleUrl = input.sampleMediaUrl || "";
      if (!sampleUrl) {
        if (!isSupabaseStorageConfigured()) {
          return NextResponse.json(
            {
              error:
                "Supabase Storage is required to host the sample PDF/Image for Meta approval (or paste a public sampleMediaUrl).",
            },
            { status: 400 }
          );
        }
        const sampleMedia = await renderHallTicketMedia({
          mode: "PDF_OVERLAY",
          outputFormat: input.headerFormat === "IMAGE" ? "IMAGE" : "PDF",
          includeQrCode: true,
          data: {
            examId: "sample-approval",
            examTitle: "Sample Examination",
            campus: "Katapadi / Udupi",
            hallTicketNo: "SAMPLE26-0001",
            studentName: "Sample Candidate",
            classOrCategory: "10th Standard",
            schoolOrCollege: "Trisha Vidya College",
            venue: "SVS Campus, Katapadi, Udupi",
            examDate: new Date(),
            reportingTime: "09:00 AM",
            institutionName: settings.name,
            institutionAddress: settings.address,
          },
        });
        const uploaded = await uploadHallTicketMedia({
          examSlug: "msg91-samples",
          hallTicketNo: `sample-${input.templateName}`,
          buffer: sampleMedia.buffer,
          outputFormat: input.headerFormat === "IMAGE" ? "IMAGE" : "PDF",
        });
        sampleUrl = uploaded.publicUrl;
      }

      components.push({
        type: "HEADER",
        format: input.headerFormat,
        example: {
          header_handle: [sampleUrl],
        },
      });
    }

    // 2. BODY Component (mandatory)
    const bodyComponent: Record<string, unknown> = {
      type: "BODY",
      text: input.bodyText,
    };
    if (uniqueNums.length > 0) {
      bodyComponent.example = {
        body_text: [input.exampleValues.slice(0, uniqueNums.length)],
      };
    }
    components.push(bodyComponent);

    // 3. Optional FOOTER
    if (input.footerText && input.footerText.trim()) {
      components.push({
        type: "FOOTER",
        text: input.footerText.trim(),
      });
    }

    const payload = {
      integrated_number: integratedNumber,
      template_name: input.templateName,
      language: input.language,
      category: input.category,
      parameter_format: "POSITIONAL",
      components,
    };

    const res = await fetch(MSG91_CREATE_TEMPLATE_URL, {
      method: "POST",
      headers: {
        authkey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data: unknown = await res.json().catch(() => null);

    if (
      !res.ok ||
      (data &&
        typeof data === "object" &&
        (("hasError" in data && Boolean((data as { hasError: unknown }).hasError)) ||
          ("status" in data &&
            String((data as { status: unknown }).status).toLowerCase() === "fail")))
    ) {
      const msg =
        data && typeof data === "object"
          ? "errors" in data && (data as { errors: unknown }).errors
            ? JSON.stringify((data as { errors: unknown }).errors)
            : "message" in data
            ? String((data as { message: unknown }).message)
            : `MSG91 returned HTTP ${res.status}`
          : `MSG91 returned HTTP ${res.status}`;
      return NextResponse.json(
        { error: `Template submission failed: ${msg}` },
        { status: 400 }
      );
    }

    return NextResponse.json({
      ok: true,
      templateName: input.templateName,
      response: data,
    });
  } catch (error) {
    console.error("[api/msg91/templates POST]", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to submit template to MSG91.",
      },
      { status: 500 }
    );
  }
}
