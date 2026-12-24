import { decryptSecret } from "@/lib/crypto";
import { prisma } from "@/lib/prisma";
import { verifyPublicMediaUrl } from "@/lib/supabase";
import { normalizeIndianPhone } from "@/lib/utils";

const MSG91_BULK_ENDPOINT =
  "https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/bulk/";

export interface Msg91Config {
  authKey: string;
  integratedNumber: string;
  confirmTemplateName: string;
  confirmNamespace: string;
  hallTicketTemplateName: string;
  hallTicketNamespace: string;
}

export interface Msg91SendResult {
  ok: boolean;
  status: string; // "SUBMITTED" | "INVALID_PHONE" | "NOT_CONFIGURED" | "FAILED: ..."
  responseBody?: unknown;
}

interface Msg91TemplateMeta {
  language: string;
  variables: string[];
  namespace: string;
}

const templateCache = new Map<
  string,
  { fetchedAt: number; map: Map<string, Msg91TemplateMeta> }
>();
const CACHE_TTL_MS = 5 * 60 * 1000;

/**
 * Fetches approved WhatsApp template metadata (exact language code like `en` / `en_GB`
 * and exact variable list like `["body_1","body_2","body_3"]`) from MSG91 and caches it.
 * Prevents Meta from silently dropping messages due to wrong language or extra variables.
 */
async function lookupTemplateMeta(
  authKey: string,
  integratedNumber: string,
  templateName: string
): Promise<Msg91TemplateMeta | null> {
  const cacheKey = integratedNumber;
  const cached = templateCache.get(cacheKey);

  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return cached.map.get(templateName) ?? null;
  }

  try {
    const res = await fetch(
      `https://api.msg91.com/api/v5/whatsapp/get-template-client/${integratedNumber}`,
      {
        headers: { authkey: authKey, Accept: "application/json" },
        cache: "no-store",
      }
    );
    if (!res.ok) return null;

    const json = (await res.json().catch(() => null)) as {
      data?: Array<{
        name?: string;
        namespace?: string;
        languages?: Array<{
          language?: string;
          status?: string;
          variables?: string[];
        }>;
      }>;
    } | null;

    const map = new Map<string, Msg91TemplateMeta>();
    for (const tpl of json?.data ?? []) {
      if (!tpl.name) continue;
      const approved =
        tpl.languages?.find((l) => (l.status || "").toLowerCase() === "approved") ??
        tpl.languages?.[0];
      if (!approved?.language) continue;
      map.set(tpl.name, {
        language: approved.language,
        variables: Array.isArray(approved.variables) ? approved.variables : [],
        namespace: tpl.namespace || "",
      });
    }

    templateCache.set(cacheKey, { fetchedAt: Date.now(), map });
    return map.get(templateName) ?? null;
  } catch {
    return null;
  }
}

/**
 * Resolves effective MSG91 configuration from InstitutionSettings with optional
 * per-exam template/namespace overrides.
 */
export async function resolveMsg91Config(overrides?: {
  confirmTemplate?: string | null;
  confirmNamespace?: string | null;
  hallTicketTemplate?: string | null;
  hallTicketNamespace?: string | null;
}): Promise<Msg91Config | null> {
  const settings = await prisma.institutionSettings.findUnique({
    where: { id: "default" },
    select: {
      msg91AuthKeyEncrypted: true,
      msg91IntegratedNumber: true,
      defaultConfirmTemplateName: true,
      defaultConfirmNamespace: true,
      defaultHallTicketTemplateName: true,
      defaultHallTicketNamespace: true,
    },
  });

  if (!settings?.msg91AuthKeyEncrypted || !settings.msg91IntegratedNumber) {
    return null;
  }

  return {
    authKey: decryptSecret(settings.msg91AuthKeyEncrypted),
    integratedNumber: settings.msg91IntegratedNumber.replace(/\D/g, ""),
    confirmTemplateName:
      overrides?.confirmTemplate?.trim() ||
      settings.defaultConfirmTemplateName?.trim() ||
      "",
    confirmNamespace:
      overrides?.confirmNamespace?.trim() ||
      settings.defaultConfirmNamespace?.trim() ||
      "",
    hallTicketTemplateName:
      overrides?.hallTicketTemplate?.trim() ||
      settings.defaultHallTicketTemplateName?.trim() ||
      "",
    hallTicketNamespace:
      overrides?.hallTicketNamespace?.trim() ||
      settings.defaultHallTicketNamespace?.trim() ||
      "",
  };
}

/**
 * Stage 1 — Instant Registration Confirmation (Text Utility Template).
 * Auto-adapts language code (`en`, `en_GB`, etc.) and exact variable count (3 vs 4 body vars).
 */
export async function sendMsg91Confirmation(params: {
  phoneRaw: string;
  studentName: string;
  hallTicketNo: string;
  examAndVenue: string;
  resourceOrInstructions: string;
  overrides?: {
    confirmTemplate?: string | null;
    confirmNamespace?: string | null;
  };
}): Promise<Msg91SendResult> {
  const phone = normalizeIndianPhone(params.phoneRaw);
  if (!phone) {
    return { ok: false, status: "INVALID_PHONE" };
  }

  let config: Msg91Config | null;
  try {
    config = await resolveMsg91Config(params.overrides);
  } catch (err) {
    return {
      ok: false,
      status: `FAILED: ${err instanceof Error ? err.message : "MSG91 config error"}`,
    };
  }

  if (!config || !config.confirmTemplateName || !config.confirmNamespace) {
    return { ok: false, status: "NOT_CONFIGURED" };
  }

  const meta = await lookupTemplateMeta(
    config.authKey,
    config.integratedNumber,
    config.confirmTemplateName
  );
  const languageCode = meta?.language || "en";
  const namespace = meta?.namespace || config.confirmNamespace;
  const vars = meta?.variables ?? ["body_1", "body_2", "body_3", "body_4"];
  const bodyVarCount = vars.filter((v) => v.startsWith("body_")).length;

  const components: Record<string, { type: string; value: string }> = {};
  if (bodyVarCount === 3) {
    // Matches `disha_registration_confirmed`: {{1}}=Name, {{2}}=Venue, {{3}}=Resource Link
    components.body_1 = { type: "text", value: params.studentName.slice(0, 100) };
    components.body_2 = { type: "text", value: params.examAndVenue.slice(0, 180) };
    components.body_3 = {
      type: "text",
      value: (params.resourceOrInstructions || "https://trishaedu.com/").slice(0, 220),
    };
  } else {
    components.body_1 = { type: "text", value: params.studentName.slice(0, 100) };
    if (vars.includes("body_2")) {
      components.body_2 = { type: "text", value: params.hallTicketNo.slice(0, 60) };
    }
    if (vars.includes("body_3")) {
      components.body_3 = { type: "text", value: params.examAndVenue.slice(0, 180) };
    }
    if (vars.includes("body_4")) {
      components.body_4 = {
        type: "text",
        value: (params.resourceOrInstructions || "Hall ticket will be shared soon.").slice(0, 220),
      };
    }
  }

  const payload = {
    integrated_number: config.integratedNumber,
    content_type: "template",
    payload: {
      messaging_product: "whatsapp",
      type: "template",
      template: {
        name: config.confirmTemplateName,
        language: {
          code: languageCode,
          policy: "deterministic",
        },
        namespace,
        to_and_components: [
          {
            to: [phone],
            components,
          },
        ],
      },
    },
  };

  return postMsg91Bulk(config.authKey, payload);
}

/**
 * Stage 2 — Hall Ticket PDF or Image Delivery (Media Utility Template).
 * Auto-adapts language code (`en`, `en_GB`, etc.) & exact variable count (3 vs 4 body vars).
 * Strictly verifies HTTP 200 + `application/pdf` (or `image/png`) BEFORE calling MSG91.
 */
export async function sendMsg91HallTicket(params: {
  phoneRaw: string;
  studentName: string;
  hallTicketNo: string;
  examAndVenue: string;
  reportingAndInstructions: string;
  pdfPublicUrl: string;
  outputFormat?: "PDF" | "IMAGE";
  overrides?: {
    hallTicketTemplate?: string | null;
    hallTicketNamespace?: string | null;
  };
}): Promise<Msg91SendResult> {
  const phone = normalizeIndianPhone(params.phoneRaw);
  if (!phone) {
    return { ok: false, status: "INVALID_PHONE" };
  }

  let config: Msg91Config | null;
  try {
    config = await resolveMsg91Config(params.overrides);
  } catch (err) {
    return {
      ok: false,
      status: `FAILED: ${err instanceof Error ? err.message : "MSG91 config error"}`,
    };
  }

  if (!config || !config.hallTicketTemplateName || !config.hallTicketNamespace) {
    return { ok: false, status: "NOT_CONFIGURED" };
  }

  const outputFormat = params.outputFormat ?? "PDF";
  const expectedMime = outputFormat === "IMAGE" ? "image/png" : "application/pdf";

  // Android `.bin` safety gate
  const verification = await verifyPublicMediaUrl(params.pdfPublicUrl, expectedMime);
  if (!verification.ok) {
    return {
      ok: false,
      status: `FAILED: Media verification (${verification.error ?? "invalid URL"})`,
    };
  }

  const meta = await lookupTemplateMeta(
    config.authKey,
    config.integratedNumber,
    config.hallTicketTemplateName
  );
  const languageCode = meta?.language || "en";
  const namespace = meta?.namespace || config.hallTicketNamespace;
  const vars = meta?.variables ?? ["header_1", "body_1", "body_2", "body_3", "body_4"];
  const bodyVarCount = vars.filter((v) => v.startsWith("body_")).length;

  const safeFilename = `${params.hallTicketNo.replace(/[^a-zA-Z0-9-_]/g, "_")}.${
    outputFormat === "IMAGE" ? "png" : "pdf"
  }`;

  const components: Record<string, { type: string; value: string; filename?: string }> = {
    header_1:
      outputFormat === "IMAGE"
        ? { type: "image", value: params.pdfPublicUrl }
        : { type: "document", filename: safeFilename, value: params.pdfPublicUrl },
    body_1: { type: "text", value: params.studentName.slice(0, 100) },
    body_2: { type: "text", value: params.hallTicketNo.slice(0, 60) },
    body_3: { type: "text", value: params.examAndVenue.slice(0, 180) },
  };

  if (bodyVarCount >= 4 && vars.includes("body_4")) {
    components.body_4 = {
      type: "text",
      value: params.reportingAndInstructions.slice(0, 200),
    };
  }

  const payload = {
    integrated_number: config.integratedNumber,
    content_type: "template",
    payload: {
      messaging_product: "whatsapp",
      type: "template",
      template: {
        name: config.hallTicketTemplateName,
        language: {
          code: languageCode,
          policy: "deterministic",
        },
        namespace,
        to_and_components: [
          {
            to: [phone],
            components,
          },
        ],
      },
    },
  };

  return postMsg91Bulk(config.authKey, payload);
}

async function postMsg91Bulk(
  authKey: string,
  payload: unknown
): Promise<Msg91SendResult> {
  try {
    const res = await fetch(MSG91_BULK_ENDPOINT, {
      method: "POST",
      headers: {
        authkey: authKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data: unknown = await res.json().catch(() => null);

    if (!res.ok) {
      const msg =
        data && typeof data === "object" && "message" in data
          ? String((data as { message: unknown }).message)
          : `HTTP ${res.status}`;
      return {
        ok: false,
        status: `FAILED: ${msg.slice(0, 120)}`,
        responseBody: data,
      };
    }

    if (
      data &&
      typeof data === "object" &&
      (("status" in data &&
        String((data as { status: unknown }).status).toLowerCase() === "fail") ||
        ("hasError" in data && Boolean((data as { hasError: unknown }).hasError)))
    ) {
      const errMsg =
        "errors" in data
          ? JSON.stringify((data as { errors: unknown }).errors)
          : "message" in data
          ? String((data as { message: unknown }).message)
          : "MSG91 rejected template payload";
      return {
        ok: false,
        status: `FAILED: ${errMsg.slice(0, 120)}`,
        responseBody: data,
      };
    }

    return { ok: true, status: "SUBMITTED", responseBody: data };
  } catch (err) {
    return {
      ok: false,
      status: `FAILED: ${err instanceof Error ? err.message.slice(0, 120) : "Network error"}`,
    };
  }
}
