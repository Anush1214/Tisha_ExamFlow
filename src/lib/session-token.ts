import { SignJWT, jwtVerify, type JWTPayload } from "jose";
import { SESSION_MAX_AGE_SECONDS } from "@/lib/constants";

export type AdminSessionRole = "SUPER_ADMIN" | "COORDINATOR";

export interface SessionPayload extends JWTPayload {
  sub: string;
  email: string;
  name: string;
  role: AdminSessionRole;
}

/**
 * Derives an Edge-compatible HMAC-SHA256 signing key from SESSION_SECRET or
 * domain-separated ENCRYPTION_KEY using Web Crypto (works in both Node & Edge runtime).
 */
async function getSessionSigningKey(): Promise<Uint8Array> {
  const explicit = process.env.SESSION_SECRET?.trim();
  const encoder = new TextEncoder();

  if (explicit && explicit.length >= 16) {
    return encoder.encode(explicit);
  }

  const baseSecret = process.env.ENCRYPTION_KEY?.trim();
  if (!baseSecret) {
    throw new Error(
      "Missing ENCRYPTION_KEY (or SESSION_SECRET) required to sign authentication sessions."
    );
  }

  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    encoder.encode(baseSecret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const derived = await crypto.subtle.sign(
    "HMAC",
    keyMaterial,
    encoder.encode("trisha-examflow-session-v1")
  );
  return new Uint8Array(derived);
}

/**
 * Signs a short-lived HS256 JWT session token for an authenticated admin user.
 */
export async function signSessionToken(user: {
  id: string;
  email: string;
  name: string;
  role: AdminSessionRole;
}): Promise<string> {
  const key = await getSessionSigningKey();
  return new SignJWT({
    email: user.email,
    name: user.name,
    role: user.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(key);
}

/**
 * Verifies a JWT session token. Returns null on expiry, tampering, or malformed input.
 */
export async function verifySessionToken(
  token: string | undefined | null
): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const key = await getSessionSigningKey();
    const { payload } = await jwtVerify(token, key, {
      algorithms: ["HS256"],
    });
    if (
      typeof payload.sub !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.name !== "string" ||
      (payload.role !== "SUPER_ADMIN" && payload.role !== "COORDINATOR")
    ) {
      return null;
    }
    return payload as SessionPayload;
  } catch {
    return null;
  }
}
