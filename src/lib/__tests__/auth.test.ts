import { describe, expect, it } from "vitest";
import {
  isAuthEnabled,
  SESSION_TTL_SECONDS,
  signSessionToken,
  timingSafeEqualStrings,
  verifySessionToken,
} from "@/lib/auth";

const TEST_SECRET = "super-secret-osm-tactical-hub-key-32-chars-min";

describe("OSM Auth Module (Web Crypto HMAC-SHA256)", () => {
  it("1. Signs and verifies a valid session token with 30-day default TTL", async () => {
    const now = 1_700_000_000;
    const token = await signSessionToken(TEST_SECRET, { nowSeconds: now });

    expect(token.split(".")).toHaveLength(2);

    const verified = await verifySessionToken(token, TEST_SECRET, now + 60);
    expect(verified.valid).toBe(true);
    if (verified.valid) {
      expect(verified.payload.sub).toBe("owner");
      expect(verified.payload.iat).toBe(now);
      expect(verified.payload.exp).toBe(now + SESSION_TTL_SECONDS);
    }
  });

  it("2. Rejects tampered payload or tampered signature", async () => {
    const now = 1_700_000_000;
    const token = await signSessionToken(TEST_SECRET, { nowSeconds: now });
    const [payloadB64, sigB64] = token.split(".");

    // Tamper signature last character
    const flippedSig = `${sigB64!.slice(0, -1)}${
      sigB64!.endsWith("A") ? "B" : "A"
    }`;
    const tamperedSigRes = await verifySessionToken(
      `${payloadB64}.${flippedSig}`,
      TEST_SECRET,
      now + 10
    );
    expect(tamperedSigRes.valid).toBe(false);

    // Tamper payload (forge extended expiration)
    const fakePayload = Buffer.from(
      JSON.stringify({ sub: "owner", iat: now, exp: now + 999_999_999 })
    )
      .toString("base64url");
    const tamperedPayloadRes = await verifySessionToken(
      `${fakePayload}.${sigB64}`,
      TEST_SECRET,
      now + 10
    );
    expect(tamperedPayloadRes.valid).toBe(false);
  });

  it("3. Rejects token signed with a different secret or malformed string", async () => {
    const now = 1_700_000_000;
    const token = await signSessionToken(TEST_SECRET, { nowSeconds: now });

    const wrongSecret = await verifySessionToken(
      token,
      "completely-different-secret-key",
      now + 10
    );
    expect(wrongSecret.valid).toBe(false);

    const malformed = await verifySessionToken(
      "not-a-valid-token",
      TEST_SECRET,
      now + 10
    );
    expect(malformed.valid).toBe(false);
  });

  it("4. Rejects expired tokens strictly at and after exp", async () => {
    const now = 1_700_000_000;
    const token = await signSessionToken(TEST_SECRET, {
      nowSeconds: now,
      ttlSeconds: 300,
    });

    const justBefore = await verifySessionToken(token, TEST_SECRET, now + 299);
    expect(justBefore.valid).toBe(true);

    const exactExp = await verifySessionToken(token, TEST_SECRET, now + 300);
    expect(exactExp.valid).toBe(false);
    if (!exactExp.valid) {
      expect(exactExp.reason).toBe("token_expired");
    }

    const afterExp = await verifySessionToken(token, TEST_SECRET, now + 500);
    expect(afterExp.valid).toBe(false);
  });

  it("5. Performs constant-time string comparison and detects auth activation", async () => {
    expect(await timingSafeEqualStrings("202699", "202699")).toBe(true);
    expect(await timingSafeEqualStrings("202699", "202698")).toBe(false);
    expect(await timingSafeEqualStrings("202699", "2026")).toBe(false);

    expect(isAuthEnabled(undefined)).toBe(false);
    expect(isAuthEnabled("   ")).toBe(false);
    expect(isAuthEnabled("1234")).toBe(true);
  });
});
