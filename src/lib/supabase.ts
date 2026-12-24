import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let cachedClient: SupabaseClient | null = null;

export function getPdfBucketName(): string {
  return process.env.SUPABASE_PDF_BUCKET?.trim() || "hall-tickets";
}

export function isSupabaseStorageConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "";
  return Boolean(
    url &&
      key &&
      !url.includes("[PROJECT_REF]") &&
      !key.includes("your-supabase-service-role-key")
  );
}

/**
 * Returns an admin Supabase client authenticated with SUPABASE_SERVICE_ROLE_KEY.
 * Server-only — never import in client components.
 */
export function getSupabaseAdmin(): SupabaseClient {
  if (cachedClient) return cachedClient;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!url || !serviceKey) {
    throw new Error(
      "Supabase Storage is not configured. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env."
    );
  }

  cachedClient = createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
  return cachedClient;
}

/**
 * Uploads a generated Hall Ticket PDF or PNG buffer to Supabase Storage with explicit
 * Content-Type (`application/pdf` or `image/png`) so Android WhatsApp never renames it to `.bin`.
 */
export async function uploadHallTicketMedia(params: {
  examSlug: string;
  hallTicketNo: string;
  buffer: Buffer;
  outputFormat: "PDF" | "IMAGE";
}): Promise<{ storagePath: string; publicUrl: string; contentType: string; filename: string }> {
  const supabase = getSupabaseAdmin();
  const bucket = getPdfBucketName();
  const safeSlug = params.examSlug.replace(/[^a-zA-Z0-9-_]/g, "-");
  const safeTicket = params.hallTicketNo.replace(/[^a-zA-Z0-9-_]/g, "_");
  const ext = params.outputFormat === "IMAGE" ? "png" : "pdf";
  const contentType = params.outputFormat === "IMAGE" ? "image/png" : "application/pdf";
  const filename = `${safeTicket}.${ext}`;
  const storagePath = `${safeSlug}/${filename}`;

  const { error } = await supabase.storage
    .from(bucket)
    .upload(storagePath, params.buffer, {
      contentType,
      cacheControl: "3600",
      upsert: true,
    });

  if (error) {
    throw new Error(`Supabase ${ext.toUpperCase()} upload failed: ${error.message}`);
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(storagePath);
  if (!data?.publicUrl) {
    throw new Error("Could not resolve public URL for uploaded Hall Ticket.");
  }

  return { storagePath, publicUrl: data.publicUrl, contentType, filename };
}

/**
 * Uploads a generated Hall Ticket PDF buffer to Supabase Storage with explicit
 * `contentType: 'application/pdf'` so Android WhatsApp never renames it to `.bin`.
 */
export async function uploadHallTicketPdf(params: {
  examSlug: string;
  hallTicketNo: string;
  pdfBuffer: Buffer;
}): Promise<{ storagePath: string; publicUrl: string }> {
  const res = await uploadHallTicketMedia({
    examSlug: params.examSlug,
    hallTicketNo: params.hallTicketNo,
    buffer: params.pdfBuffer,
    outputFormat: "PDF",
  });
  return { storagePath: res.storagePath, publicUrl: res.publicUrl };
}

/**
 * Uploads an image or PDF asset (official Trisha logo or blank Hall Ticket template)
 * to Supabase Storage and returns its public URL.
 */
export async function uploadAssetFile(params: {
  folder: "branding" | "templates";
  fileName: string;
  contentType: string;
  buffer: Buffer;
}): Promise<{ storagePath: string; publicUrl: string }> {
  const supabase = getSupabaseAdmin();
  const bucket = getPdfBucketName();
  const safeName = params.fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storagePath = `assets/${params.folder}/${Date.now()}-${safeName}`;

  const { error } = await supabase.storage
    .from(bucket)
    .upload(storagePath, params.buffer, {
      contentType: params.contentType,
      cacheControl: "86400",
      upsert: true,
    });

  if (error) {
    throw new Error(`Supabase asset upload failed: ${error.message}`);
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(storagePath);
  return { storagePath, publicUrl: data.publicUrl };
}

/**
 * CRITICAL — Android WhatsApp `.bin` Prevention:
 * Rejects Google Drive / raw GitHub URLs and verifies via HEAD (fallback GET range)
 * that the URL returns HTTP 200 and `Content-Type` includes the expected MIME type
 * (`application/pdf` for PDFs or `image/png` / `image/jpeg` for Images).
 */
export async function verifyPublicMediaUrl(
  url: string,
  expectedMime: "application/pdf" | "image/png" = "application/pdf",
  maxAttempts = 3
): Promise<{ ok: boolean; status?: number; contentType?: string; error?: string }> {
  const lower = url.toLowerCase();
  if (
    lower.includes("drive.google.com") ||
    lower.includes("docs.google.com") ||
    lower.includes("raw.githubusercontent.com")
  ) {
    return {
      ok: false,
      error:
        "Blocked URL source: Google Drive and raw.githubusercontent.com return application/octet-stream, causing Android WhatsApp to rename files to .bin. Use Supabase Storage.",
    };
  }

  let lastError = "Unknown verification failure";
  let lastStatus: number | undefined;
  let lastContentType: string | undefined;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      let res = await fetch(url, {
        method: "HEAD",
        cache: "no-store",
        redirect: "follow",
      });

      if (res.status === 405 || res.status === 403) {
        res = await fetch(url, {
          method: "GET",
          headers: { Range: "bytes=0-1024" },
          cache: "no-store",
          redirect: "follow",
        });
      }

      lastStatus = res.status;
      lastContentType = res.headers.get("content-type") ?? "";

      if (res.status === 200 || res.status === 206) {
        if (lastContentType.toLowerCase().includes(expectedMime)) {
          return { ok: true, status: res.status, contentType: lastContentType };
        }
        lastError = `Expected Content-Type ${expectedMime} but received "${lastContentType || "none"}"`;
      } else {
        lastError = `HTTP ${res.status} while verifying Hall Ticket URL`;
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }

    if (attempt < maxAttempts) {
      await new Promise((r) => setTimeout(r, 400 * attempt));
    }
  }

  return {
    ok: false,
    status: lastStatus,
    contentType: lastContentType,
    error: lastError,
  };
}

export async function verifyPublicPdfUrl(
  url: string,
  maxAttempts = 3
): Promise<{ ok: boolean; status?: number; contentType?: string; error?: string }> {
  return verifyPublicMediaUrl(url, "application/pdf", maxAttempts);
}
