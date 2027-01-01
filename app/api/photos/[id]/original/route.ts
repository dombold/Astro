import { attachment, fileStream } from "@/lib/download";
import { parseRange } from "@/lib/files";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { originalPath } from "@/lib/storage";

type Ctx = { params: Promise<{ id: string }> };

/** Downloads the untouched original. Supports ranges so big downloads can resume. */
export async function GET(req: Request, { params }: Ctx) {
  if (!(await getSession())) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const photo = await prisma.photo.findFirst({
    where: { id, completedAt: { not: null } },
    select: { originalName: true, sizeBytes: true },
  });
  if (!photo) return Response.json({ error: "Photo not found" }, { status: 404 });

  const size = Number(photo.sizeBytes);
  const etag = `"${id}"`; // originals never change
  const ifRange = req.headers.get("if-range");
  const range = ifRange && ifRange !== etag ? null : parseRange(req.headers.get("range"), size);
  if (range === "invalid") return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });

  const { start, end } = range ?? { start: 0, end: size - 1 };
  const headers = new Headers({
    "Content-Type": "application/octet-stream",
    "Content-Disposition": attachment(photo.originalName),
    "Content-Length": String(end - start + 1),
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, no-store",
    ETag: etag,
  });
  if (range) headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
  return new Response(fileStream(originalPath(id), { start, end }), { status: range ? 206 : 200, headers });
}
