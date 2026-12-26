import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const PREMIUM_DIR = path.join(process.cwd(), "components", "premium");

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  if (!/^pro-[a-z0-9-]+$/.test(slug)) {
    return NextResponse.json({ error: "INVALID_SLUG" }, { status: 404 });
  }

  const filePath = path.join(PREMIUM_DIR, `${slug}.tsx`);
  if (!filePath.startsWith(PREMIUM_DIR)) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }

  try {
    const source = await readFile(filePath, "utf8");
    return new Response(source, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "public, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  }
}
