import { readFile } from "node:fs/promises";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { previewPath } from "@/lib/storage";

type Ctx = { params: Promise<{ id: string }> };

/** The WebP preview: ?size=thumb or the large one. */
export async function GET(req: Request, { params }: Ctx) {
  if (!(await getSession())) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const photo = await prisma.photo.findFirst({
    where: { id, completedAt: { not: null }, previewWidth: { not: null } },
    select: { id: true },
  });
  if (!photo) return Response.json({ error: "Preview not found" }, { status: 404 });
  const size = new URL(req.url).searchParams.get("size") === "thumb" ? "thumb" : "large";
  return new Response(new Uint8Array(await readFile(previewPath(id, size))), {
    headers: { "Content-Type": "image/webp", "Cache-Control": "private, max-age=86400" },
  });
}
