import { readSiteImage } from "@/lib/site-images";

export async function GET(_: Request, { params }: { params: Promise<{ name: string }> }) {
  const img = await readSiteImage((await params).name);
  if (!img) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(img.buf), { headers: { "Content-Type": img.type, "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" } });
}
