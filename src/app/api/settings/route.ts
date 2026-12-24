import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { encryptSecret } from "@/lib/crypto";
import { DEFAULT_CAMPUS_PRESETS, DEFAULT_INSTITUTION } from "@/lib/constants";
import { getServerSession } from "@/lib/auth";

const campusPresetSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  shortName: z.string().min(1),
  code: z.string().min(1).max(12),
  alternateCodes: z.array(z.string()).optional(),
  city: z.string().min(1),
  defaultVenue: z.string().min(1),
});

const settingsUpdateSchema = z.object({
  name: z.string().min(2).max(160).optional(),
  tagline: z.string().max(240).optional(),
  logoUrl: z.string().nullable().optional(),
  address: z.string().max(400).optional(),
  helplinePhones: z.string().max(200).optional(),
  defaultSupportEmail: z.string().email().or(z.literal("")).optional(),
  campusPresets: z.array(campusPresetSchema).optional(),
  msg91AuthKey: z.string().optional(), // Empty string = keep existing
  clearMsg91AuthKey: z.boolean().optional(),
  msg91IntegratedNumber: z.string().max(30).nullable().optional(),
  defaultConfirmTemplateName: z.string().max(120).nullable().optional(),
  defaultConfirmNamespace: z.string().max(120).nullable().optional(),
  defaultHallTicketTemplateName: z.string().max(120).nullable().optional(),
  defaultHallTicketNamespace: z.string().max(120).nullable().optional(),
});

export async function GET() {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const row = await prisma.institutionSettings.findUnique({
      where: { id: "default" },
    });

    return NextResponse.json({
      settings: {
        name: row?.name ?? DEFAULT_INSTITUTION.name,
        tagline: row?.tagline ?? DEFAULT_INSTITUTION.tagline,
        logoUrl: row?.logoUrl ?? null,
        address: row?.address ?? DEFAULT_INSTITUTION.address,
        helplinePhones: row?.helplinePhones ?? DEFAULT_INSTITUTION.helplinePhones,
        defaultSupportEmail:
          row?.defaultSupportEmail ?? DEFAULT_INSTITUTION.defaultSupportEmail,
        campusPresets: row?.campusPresetsJson ?? DEFAULT_CAMPUS_PRESETS,
        hasMsg91AuthKey: Boolean(row?.msg91AuthKeyEncrypted),
        msg91IntegratedNumber: row?.msg91IntegratedNumber ?? "",
        defaultConfirmTemplateName: row?.defaultConfirmTemplateName ?? "",
        defaultConfirmNamespace: row?.defaultConfirmNamespace ?? "",
        defaultHallTicketTemplateName: row?.defaultHallTicketTemplateName ?? "",
        defaultHallTicketNamespace: row?.defaultHallTicketNamespace ?? "",
      },
      serviceAccountEmail: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim() || "",
    });
  } catch (error) {
    console.error("[api/settings GET]", error);
    return NextResponse.json(
      { error: "Unable to load institution settings. Verify DATABASE_URL." },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body: unknown = await request.json().catch(() => null);
    const parsed = settingsUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid settings payload." },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const data: Prisma.InstitutionSettingsUpdateInput = {};

    if (input.name !== undefined) data.name = input.name;
    if (input.tagline !== undefined) data.tagline = input.tagline;
    if (input.logoUrl !== undefined) data.logoUrl = input.logoUrl;
    if (input.address !== undefined) data.address = input.address;
    if (input.helplinePhones !== undefined) data.helplinePhones = input.helplinePhones;
    if (input.defaultSupportEmail !== undefined) {
      data.defaultSupportEmail =
        input.defaultSupportEmail || DEFAULT_INSTITUTION.defaultSupportEmail;
    }
    if (input.campusPresets !== undefined) {
      data.campusPresetsJson = input.campusPresets as unknown as Prisma.InputJsonValue;
    }
    if (input.msg91IntegratedNumber !== undefined) {
      data.msg91IntegratedNumber = input.msg91IntegratedNumber
        ? input.msg91IntegratedNumber.replace(/\D/g, "")
        : null;
    }
    if (input.defaultConfirmTemplateName !== undefined) {
      data.defaultConfirmTemplateName = input.defaultConfirmTemplateName?.trim() || null;
    }
    if (input.defaultConfirmNamespace !== undefined) {
      data.defaultConfirmNamespace = input.defaultConfirmNamespace?.trim() || null;
    }
    if (input.defaultHallTicketTemplateName !== undefined) {
      data.defaultHallTicketTemplateName =
        input.defaultHallTicketTemplateName?.trim() || null;
    }
    if (input.defaultHallTicketNamespace !== undefined) {
      data.defaultHallTicketNamespace = input.defaultHallTicketNamespace?.trim() || null;
    }

    if (input.clearMsg91AuthKey) {
      data.msg91AuthKeyEncrypted = null;
    } else if (input.msg91AuthKey && input.msg91AuthKey.trim().length > 0) {
      data.msg91AuthKeyEncrypted = encryptSecret(input.msg91AuthKey.trim());
    }

    const updated = await prisma.institutionSettings.upsert({
      where: { id: "default" },
      update: data,
      create: {
        id: "default",
        name: input.name ?? DEFAULT_INSTITUTION.name,
        tagline: input.tagline ?? DEFAULT_INSTITUTION.tagline,
        logoUrl: input.logoUrl ?? null,
        address: input.address ?? DEFAULT_INSTITUTION.address,
        helplinePhones: input.helplinePhones ?? DEFAULT_INSTITUTION.helplinePhones,
        defaultSupportEmail:
          input.defaultSupportEmail || DEFAULT_INSTITUTION.defaultSupportEmail,
        campusPresetsJson: (input.campusPresets ??
          DEFAULT_CAMPUS_PRESETS) as unknown as Prisma.InputJsonValue,
        msg91AuthKeyEncrypted:
          input.msg91AuthKey && input.msg91AuthKey.trim()
            ? encryptSecret(input.msg91AuthKey.trim())
            : null,
        msg91IntegratedNumber: input.msg91IntegratedNumber
          ? input.msg91IntegratedNumber.replace(/\D/g, "")
          : null,
        defaultConfirmTemplateName: input.defaultConfirmTemplateName?.trim() || null,
        defaultConfirmNamespace: input.defaultConfirmNamespace?.trim() || null,
        defaultHallTicketTemplateName: input.defaultHallTicketTemplateName?.trim() || null,
        defaultHallTicketNamespace: input.defaultHallTicketNamespace?.trim() || null,
      },
    });

    return NextResponse.json({
      ok: true,
      hasMsg91AuthKey: Boolean(updated.msg91AuthKeyEncrypted),
      logoUrl: updated.logoUrl,
    });
  } catch (error) {
    console.error("[api/settings PUT]", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to save settings." },
      { status: 500 }
    );
  }
}
