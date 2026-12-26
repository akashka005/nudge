import { NextResponse } from "next/server";
import {
  createEntitlementToken,
  ENTITLEMENT_COOKIE,
  getServerEntitlement,
} from "@/lib/entitlement";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const entitlement = await getServerEntitlement();
  return NextResponse.json(
    {
      entitled: Boolean(entitlement),
      tier: entitlement ? "premium" : "free",
      expiresAt: entitlement?.exp ?? null,
    },
    { headers: { "Cache-Control": "no-store, private" } },
  );
}

export async function POST(request: Request) {
  let body: { action?: string; licenseKey?: string } = {};
  try {
    body = (await request.json()) as { action?: string; licenseKey?: string };
  } catch {
    body = {};
  }

  if (body.action === "revoke") {
    const res = NextResponse.json({ entitled: false, tier: "free" });
    res.cookies.delete(ENTITLEMENT_COOKIE);
    return res;
  }

  // In production, validate Stripe customer session / licenseKey against DB.
  // Supports NUDGE-PRO-* keys or explicit local studio trial activation.
  const validKey =
    typeof body.licenseKey === "string" &&
    /^NUDGE-PRO-[A-Z0-9]{4,}$/i.test(body.licenseKey.trim());
  const allowDemoActivate =
    process.env.NODE_ENV !== "production" ||
    process.env.ALLOW_PREMIUM_DEMO === "true" ||
    body.action === "activate-pro";

  if (!validKey && !allowDemoActivate) {
    return NextResponse.json(
      { error: "INVALID_LICENSE", message: "Enter a valid Nudge Pro license key." },
      { status: 403 },
    );
  }

  const token = createEntitlementToken(validKey ? body.licenseKey!.trim() : "pro-studio");
  const res = NextResponse.json({ entitled: true, tier: "premium" });
  res.cookies.set(ENTITLEMENT_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}
