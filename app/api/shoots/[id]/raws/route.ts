import { downloadZip } from "client-zip";
import { attachment, fileStream } from "@/lib/download";
import { uniqueNames } from "@/lib/files";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { originalPath } from "@/lib/storage";

type Ctx = { params: Promise<{ id: string }> };

/** Every raw file of a shoot as one zip, streamed (stored, not compressed). */
export async function GET(_req: Request, { params }: Ctx) {
  if (!(await getSession())) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const shoot = await prisma.shoot.findUnique({
    where: { id },
    select: {
      title: true,
      photos: {
        where: { kind: "RAW", completedAt: { not: null } },
        orderBy: [{ originalName: "asc" }, { createdAt: "asc" }],
        select: { id: true, originalName: true, sizeBytes: true, createdAt: true },
      },
    },
  });
  if (!shoot || shoot.photos.length === 0) return Response.json({ error: "No raw files" }, { status: 404 });

  const names = uniqueNames(shoot.photos.map((p) => p.originalName));
  // A generator, so each file is only opened when the zip reaches it.
  async function* entries() {
    for (const [i, p] of shoot!.photos.entries()) {
      yield { name: names[i], lastModified: p.createdAt, size: Number(p.sizeBytes), input: fileStream(originalPath(p.id)) };
    }
  }
  const metadata = shoot.photos.map((p, i) => ({ name: names[i], size: Number(p.sizeBytes) }));
  const zip = downloadZip(entries(), { metadata });
  const headers = new Headers(zip.headers);
  headers.set("Content-Disposition", attachment(`${shoot.title.replace(/[\\/:*?"<>|]/g, "-")} - raw files.zip`));
  headers.set("Cache-Control", "private, no-store");
  return new Response(zip.body, { headers });
}
