import crypto from "crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12; // 96-bit recommended IV for GCM
const AUTH_TAG_LENGTH = 16; // 128-bit GCM auth tag
const ENCODING_PREFIX = "v1";

/**
 * Reads and validates the 32-byte hex ENCRYPTION_KEY from the environment.
 * Throws a clear error if missing or malformed so secrets are never silently downgraded.
 */
function getEncryptionKey(): Buffer {
  const raw = process.env.ENCRYPTION_KEY?.trim();
  if (!raw) {
    throw new Error(
      "ENCRYPTION_KEY environment variable is not set. Generate one with: node -e \"console.log(require('crypto').randomBytes(32).toString('hex'))\""
    );
  }
  if (!/^[0-9a-fA-F]{64}$/.test(raw)) {
    throw new Error(
      "ENCRYPTION_KEY must be a 64-character hexadecimal string (32 bytes for AES-256-GCM)."
    );
  }
  return Buffer.from(raw, "hex");
}

/**
 * Encrypts sensitive plaintext (SMTP passwords, MSG91 auth keys) using AES-256-GCM
 * with a fresh random 12-byte IV and 16-byte authentication tag.
 *
 * Output format: `v1:<iv_base64>:<authTag_base64>:<ciphertext_base64>`
 */
export function encryptSecret(plaintext: string): string {
  if (!plaintext) {
    throw new Error("Cannot encrypt an empty secret.");
  }
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv, {
    authTagLength: AUTH_TAG_LENGTH,
  });

  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return [
    ENCODING_PREFIX,
    iv.toString("base64"),
    authTag.toString("base64"),
    encrypted.toString("base64"),
  ].join(":");
}

/**
 * Decrypts a secret produced by `encryptSecret()`.
 * Rejects tampered ciphertexts via GCM auth-tag verification.
 */
export function decryptSecret(payload: string): string {
  if (!payload) {
    throw new Error("Cannot decrypt an empty payload.");
  }
  const parts = payload.split(":");
  if (parts.length !== 4 || parts[0] !== ENCODING_PREFIX) {
    throw new Error("Invalid encrypted secret format.");
  }

  const [, ivB64, authTagB64, ciphertextB64] = parts;
  if (!ivB64 || !authTagB64 || !ciphertextB64) {
    throw new Error("Malformed encrypted secret components.");
  }

  const key = getEncryptionKey();
  const iv = Buffer.from(ivB64, "base64");
  const authTag = Buffer.from(authTagB64, "base64");
  const ciphertext = Buffer.from(ciphertextB64, "base64");

  if (iv.length !== IV_LENGTH) {
    throw new Error("Invalid IV length in encrypted secret.");
  }
  if (authTag.length !== AUTH_TAG_LENGTH) {
    throw new Error("Invalid auth tag length in encrypted secret.");
  }

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv, {
    authTagLength: AUTH_TAG_LENGTH,
  });
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

/**
 * Produces a safe masked display hint for UI (e.g., `••••9a2f`).
 * Never exposes the underlying secret value.
 */
export function maskSecret(value: string | null | undefined): string {
  if (!value) return "Not configured";
  return "••••••••••••";
}

/**
 * Reads QR_HMAC_SECRET for signing & verifying Hall Ticket QR verification URLs.
 */
function getQrHmacSecret(): string {
  const secret = process.env.QR_HMAC_SECRET?.trim();
  if (!secret || secret.length < 16) {
    throw new Error(
      "QR_HMAC_SECRET must be set and at least 16 characters long."
    );
  }
  return secret;
}

/**
 * Generates a 12-character URL-safe HMAC-SHA256 signature for a Hall Ticket QR code.
 */
export function signHallTicketQr(examId: string, hallTicketNo: string): string {
  const secret = getQrHmacSecret();
  const message = `${examId}:${hallTicketNo}`;
  return crypto
    .createHmac("sha256", secret)
    .update(message, "utf8")
    .digest("base64url")
    .slice(0, 12);
}

/**
 * Verifies a Hall Ticket QR HMAC signature using constant-time comparison.
 */
export function verifyHallTicketQr(
  examId: string,
  hallTicketNo: string,
  providedSig: string
): boolean {
  if (!examId || !hallTicketNo || !providedSig) return false;
  const expected = signHallTicketQr(examId, hallTicketNo);
  const expectedBuf = Buffer.from(expected, "utf8");
  const providedBuf = Buffer.from(providedSig.trim(), "utf8");
  if (expectedBuf.length !== providedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

/**
 * Builds the canonical tamper-proof Hall Ticket QR verification URL.
 */
export function buildVerifyUrl(examId: string, hallTicketNo: string): string {
  const rawBase =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.trim()}`
      : process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL.trim()}`
      : "http://localhost:3000");
  const baseUrl = rawBase.replace(/\/+$/, "");
  const sig = signHallTicketQr(examId, hallTicketNo);
  const params = new URLSearchParams({
    exam: examId,
    reg: hallTicketNo,
    sig,
  });
  return `${baseUrl}/verify?${params.toString()}`;
}

/**
 * Generates a dedicated 12-char HMAC-SHA256 signature for a Final Marks Report QR code.
 * Uses a distinct `report:` domain separator so Hall Ticket & Report signatures are never interchangeable.
 */
export function signReportQr(examId: string, hallTicketNo: string): string {
  const secret = getQrHmacSecret();
  const message = `report:${examId}:${hallTicketNo}`;
  return crypto
    .createHmac("sha256", secret)
    .update(message, "utf8")
    .digest("base64url")
    .slice(0, 12);
}

export function verifyReportQr(
  examId: string,
  hallTicketNo: string,
  providedSig: string
): boolean {
  if (!examId || !hallTicketNo || !providedSig) return false;
  const expected = signReportQr(examId, hallTicketNo);
  const expectedBuf = Buffer.from(expected, "utf8");
  const providedBuf = Buffer.from(providedSig.trim(), "utf8");
  if (expectedBuf.length !== providedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

/**
 * Builds the public digital scorecard verification URL for Marks Report QR codes.
 * Opens a read-only digital scorecard (never gate attendance check-in).
 */
export function buildReportVerifyUrl(examId: string, hallTicketNo: string): string {
  const rawBase =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.trim()}`
      : process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL.trim()}`
      : "http://localhost:3000");
  const baseUrl = rawBase.replace(/\/+$/, "");
  const sig = signReportQr(examId, hallTicketNo);
  const params = new URLSearchParams({
    exam: examId,
    reg: hallTicketNo,
    sig,
  });
  return `${baseUrl}/report-verify?${params.toString()}`;
}

/**
 * Constant-time string equality check (for CRON_SECRET, Gate PIN, etc.).
 */
export function safeEqual(a: string, b: string): boolean {
  const aBuf = Buffer.from(a, "utf8");
  const bBuf = Buffer.from(b, "utf8");
  if (aBuf.length !== bBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, bBuf);
}
