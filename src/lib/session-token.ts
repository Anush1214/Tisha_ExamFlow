import { SESSION_MAX_AGE_SECONDS } from "@/lib/constants";

export type AdminSessionRole = "SUPER_ADMIN" | "COORDINATOR";

export interface SessionPayload {
  sub: string;
  email: string;
  name: string;
  role: AdminSessionRole;
  iat: number;
  exp: number;
}

const JWT_HEADER_B64 = toBase64Url(
  new TextEncoder().encode(JSON.stringify({ alg: "HS256", typ: "JWT" }))
);

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(b64url: string): Uint8Array {
  const padded = b64url.replace(/-/g, "+").replace(/_/g, "/") +
    "=".repeat((4 - (b64url.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Derives an Edge-native HMAC-SHA256 CryptoKey from SESSION_SECRET or
 * domain-separated ENCRYPTION_KEY using Web Crypto (zero external dependencies).
 */
async function getSessionHmacKey(): Promise<CryptoKey> {
  const explicit = process.env.SESSION_SECRET?.trim();
  const encoder = new TextEncoder();

  let rawKeyBytes: ArrayBuffer;
  if (explicit && explicit.length >= 16) {
    rawKeyBytes = encoder.encode(explicit).buffer as ArrayBuffer;
  } else {
    const baseSecret = process.env.ENCRYPTION_KEY?.trim();
    if (!baseSecret) {
      throw new Error(
        "Missing ENCRYPTION_KEY (or SESSION_SECRET) required to sign authentication sessions."
      );
    }
    const baseKey = await crypto.subtle.importKey(
      "raw",
      encoder.encode(baseSecret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    rawKeyBytes = await crypto.subtle.sign(
      "HMAC",
      baseKey,
      encoder.encode("trisha-examflow-session-v1")
    );
  }

  return crypto.subtle.importKey(
    "raw",
    rawKeyBytes,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

/**
 * Signs a short-lived HS256 JWT session token using Edge-native Web Crypto.
 */
export async function signSessionToken(user: {
  id: string;
  email: string;
  name: string;
  role: AdminSessionRole;
}): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const payload: SessionPayload = {
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    iat: now,
    exp: now + SESSION_MAX_AGE_SECONDS,
  };

  const encoder = new TextEncoder();
  const payloadB64 = toBase64Url(encoder.encode(JSON.stringify(payload)));
  const signingInput = `${JWT_HEADER_B64}.${payloadB64}`;

  const key = await getSessionHmacKey();
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(signingInput)
  );
  const sigB64 = toBase64Url(new Uint8Array(signature));
  return `${signingInput}.${sigB64}`;
}

/**
 * Verifies an HS256 JWT session token using Web Crypto `crypto.subtle.verify`.
 * Returns null on expiry, tampering, or malformed input.
 */
export async function verifySessionToken(
  token: string | undefined | null
): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [headerB64, payloadB64, sigB64] = parts;
    if (!headerB64 || !payloadB64 || !sigB64) return null;

    const header = JSON.parse(
      new TextDecoder().decode(fromBase64Url(headerB64))
    ) as { alg?: string };
    if (header.alg !== "HS256") return null;

    const key = await getSessionHmacKey();
    const signingInput = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
    const sigBytes = fromBase64Url(sigB64);

    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      sigBytes.buffer.slice(sigBytes.byteOffset, sigBytes.byteOffset + sigBytes.byteLength) as ArrayBuffer,
      signingInput
    );
    if (!valid) return null;

    const payload = JSON.parse(
      new TextDecoder().decode(fromBase64Url(payloadB64))
    ) as Partial<SessionPayload>;

    const now = Math.floor(Date.now() / 1000);
    if (
      typeof payload.sub !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.name !== "string" ||
      typeof payload.exp !== "number" ||
      payload.exp < now ||
      (payload.role !== "SUPER_ADMIN" && payload.role !== "COORDINATOR")
    ) {
      return null;
    }

    return payload as SessionPayload;
  } catch {
    return null;
  }
}
