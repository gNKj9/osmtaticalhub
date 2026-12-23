export const AUTH_COOKIE_NAME = "osm_hub_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

export interface SessionPayload {
  sub: "owner";
  iat: number;
  exp: number;
}

export type VerifyTokenResult =
  | { valid: true; payload: SessionPayload }
  | { valid: false; reason: string };

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i] ?? 0);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(input: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]+$/.test(input)) {
    return null;
  }
  const padded =
    input.replace(/-/g, "+").replace(/_/g, "/") +
    "=".repeat((4 - (input.length % 4)) % 4);
  try {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

export function isAuthEnabled(pin: string | undefined): boolean {
  return typeof pin === "string" && pin.trim().length > 0;
}

/**
 * Constant-time string comparison using SHA-256 digests so timing never leaks
 * length or matching prefix characters. Works in both Edge Runtime and Node.js.
 */
export async function timingSafeEqualStrings(
  a: string,
  b: string
): Promise<boolean> {
  const [digestA, digestB] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(a)),
    crypto.subtle.digest("SHA-256", encoder.encode(b)),
  ]);

  const bytesA = new Uint8Array(digestA);
  const bytesB = new Uint8Array(digestB);

  let diff = 0;
  for (let i = 0; i < bytesA.length; i += 1) {
    diff |= (bytesA[i] ?? 0) ^ (bytesB[i] ?? 0);
  }
  return diff === 0;
}

export async function signSessionToken(
  secret: string,
  options: { nowSeconds?: number; ttlSeconds?: number } = {}
): Promise<string> {
  if (!secret || secret.trim().length === 0) {
    throw new Error("AUTH_SECRET é obrigatório para assinar sessões.");
  }

  const nowSeconds = options.nowSeconds ?? Math.floor(Date.now() / 1000);
  const ttlSeconds = options.ttlSeconds ?? SESSION_TTL_SECONDS;

  const payload: SessionPayload = {
    sub: "owner",
    iat: nowSeconds,
    exp: nowSeconds + ttlSeconds,
  };

  const payloadB64 = bytesToBase64Url(encoder.encode(JSON.stringify(payload)));
  const key = await importHmacKey(secret);
  const signatureBuffer = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(payloadB64)
  );
  const signatureB64 = bytesToBase64Url(new Uint8Array(signatureBuffer));

  return `${payloadB64}.${signatureB64}`;
}

export async function verifySessionToken(
  token: string | undefined | null,
  secret: string | undefined | null,
  nowSeconds: number = Math.floor(Date.now() / 1000)
): Promise<VerifyTokenResult> {
  if (!token || !secret || secret.trim().length === 0) {
    return { valid: false, reason: "missing_token_or_secret" };
  }

  const parts = token.split(".");
  if (parts.length !== 2) {
    return { valid: false, reason: "malformed_token" };
  }

  const [payloadB64, signatureB64] = parts;
  if (!payloadB64 || !signatureB64) {
    return { valid: false, reason: "malformed_token" };
  }

  const signatureBytes = base64UrlToBytes(signatureB64);
  if (!signatureBytes) {
    return { valid: false, reason: "invalid_signature_encoding" };
  }

  const key = await importHmacKey(secret);
  const signatureCopy = new Uint8Array(signatureBytes);
  const isValidSig = await crypto.subtle.verify(
    "HMAC",
    key,
    signatureCopy,
    encoder.encode(payloadB64)
  );

  if (!isValidSig) {
    return { valid: false, reason: "invalid_signature" };
  }

  const payloadBytes = base64UrlToBytes(payloadB64);
  if (!payloadBytes) {
    return { valid: false, reason: "invalid_payload_encoding" };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(decoder.decode(payloadBytes));
  } catch {
    return { valid: false, reason: "invalid_payload_json" };
  }

  if (
    typeof parsed !== "object" ||
    parsed === null ||
    (parsed as Partial<SessionPayload>).sub !== "owner" ||
    typeof (parsed as Partial<SessionPayload>).iat !== "number" ||
    typeof (parsed as Partial<SessionPayload>).exp !== "number"
  ) {
    return { valid: false, reason: "invalid_payload_claims" };
  }

  const payload = parsed as SessionPayload;
  if (payload.exp <= nowSeconds) {
    return { valid: false, reason: "token_expired" };
  }

  return { valid: true, payload };
}
