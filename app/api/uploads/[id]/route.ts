import { CHUNK_BYTES } from "@/lib/files";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { makePreviews, writeChunk } from "@/lib/storage";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Receives one chunk: PUT ?offset=<bytes already sent>, raw bytes as the body.
 * Always answers with `received`, so after a dropped connection the browser carries on from there.
 * The chunk that completes the file (or an empty one, if that answer got lost) finishes the upload.
 */
export async function PUT(req: Request, { params }: Ctx) {
  const session = await getSession();
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const photo = await prisma.photo.findUnique({
    where: { id },
    select: { uploadedById: true, kind: true, sizeBytes: true, receivedBytes: true, completedAt: true },
  });
  if (!photo) return Response.json({ error: "Upload not found" }, { status: 404 });
  if (photo.uploadedById !== session.userId) return Response.json({ error: "Forbidden" }, { status: 403 });

  const size = Number(photo.sizeBytes);
  if (photo.completedAt) return Response.json({ received: size, done: true });

  const offset = Number(new URL(req.url).searchParams.get("offset") ?? NaN);
  const received = Number(photo.receivedBytes);
  if (offset !== received) return Response.json({ error: "Out of step", received }, { status: 409 });
  if (Number(req.headers.get("content-length") ?? NaN) > CHUNK_BYTES) {
    return Response.json({ error: "Chunk too large" }, { status: 413 });
  }
  const chunk = new Uint8Array(await req.arrayBuffer());
  if (chunk.length > CHUNK_BYTES || offset + chunk.length > size) {
    return Response.json({ error: "Chunk too large" }, { status: 413 });
  }

  const total = offset + chunk.length;
  if (chunk.length > 0) {
    await writeChunk(id, offset, chunk);
    // Only moves on if no other request got in first.
    const { count } = await prisma.photo.updateMany({
      where: { id, receivedBytes: offset, completedAt: null },
      data: { receivedBytes: total },
    });
    if (count === 0) return Response.json({ error: "Out of step", received: offset }, { status: 409 });
  }
  if (total < size) return Response.json({ received: total, done: false });

  const preview = photo.kind === "FINISHED" ? await makePreviews(id) : null;
  await prisma.photo.updateMany({
    where: { id, completedAt: null },
    data: { completedAt: new Date(), previewWidth: preview?.width, previewHeight: preview?.height },
  });
  return Response.json({ received: size, done: true });
}
