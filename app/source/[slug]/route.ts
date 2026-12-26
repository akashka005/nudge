import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

const base = path.join(process.cwd(), "components", "library");
export const dynamic = "force-static";
export const dynamicParams = false;

export async function generateStaticParams() {
  return (await readdir(base))
    .filter((name) => name.endsWith(".tsx"))
    .map((name) => ({ slug: name.slice(0, -4) }));
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  if (!/^[a-z0-9-]+$/.test(slug)) return new Response(null, { status: 404 });
  try {
    const source = await readFile(path.join(base, slug + ".tsx"), "utf8");
    return new Response(source, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}
