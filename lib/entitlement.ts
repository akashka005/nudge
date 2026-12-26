import crypto from "node:crypto";
import { cookies } from "next/headers";

export const ENTITLEMENT_COOKIE = "nudge_pro_entitlement";

function getSigningSecret(): string {
  return (
    process.env.PREMIUM_SIGNING_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    "nudge-local-dev-premium-signing-secret-change-in-prod"
  );
}

export interface EntitlementPayload {
  tier: "premium";
  sub: string;
  exp: number;
}

function signData(data: string): string {
  return crypto
    .createHmac("sha256", getSigningSecret())
    .update(data)
    .digest("base64url");
}

export function createEntitlementToken(
  sub = "pro-member",
  ttlSeconds = 60 * 60 * 24 * 30,
): string {
  const payload: EntitlementPayload = {
    tier: "premium",
    sub,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url",
  );
  const sig = signData(encoded);
  return `${encoded}.${sig}`;
}

export function verifyEntitlementToken(
  token: string | undefined,
): EntitlementPayload | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expected = signData(encoded);
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as EntitlementPayload;
    if (parsed.tier !== "premium") return null;
    if (typeof parsed.exp !== "number" || parsed.exp < Date.now() / 1000) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function getServerEntitlement(): Promise<EntitlementPayload | null> {
  const store = await cookies();
  const token = store.get(ENTITLEMENT_COOKIE)?.value;
  return verifyEntitlementToken(token);
}
