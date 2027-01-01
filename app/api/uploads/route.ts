import { z } from "zod";
import { uploadProblem } from "@/lib/files";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { createOriginal } from "@/lib/storage";
import { removeStalledUploads } from "@/lib/stalledUploads";

const Body = z.object({
  shootId: z.string().min(1).max(50),
  kind: z.enum(["FINISHED", "RAW"]),
  name: z.string().min(1).max(255),
  size: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
});

const ABANDONED_AFTER_MS = 48 * 60 * 60 * 1000;

/** Starts an upload. The bytes follow as PUT /api/uploads/[id]. */
export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid upload" }, { status: 400 });
  const { shootId, kind, size } = parsed.data;
  // Keep just the file name, without control characters.
  const name = parsed.data.name.split(/[\\/]/).pop()!.replace(/\p{Cc}/gu, "").trim();
  const problem = uploadProblem(kind, name, size);
  if (problem) return Response.json({ error: problem }, { status: 400 });

  const shoot = await prisma.shoot.findUnique({ where: { id: shootId }, select: { id: true } });
  if (!shoot) return Response.json({ error: "Shoot not found" }, { status: 404 });

  await removeStalledUploads({}, ABANDONED_AFTER_MS);
  const photo = await prisma.photo.create({
    data: { shootId, kind, originalName: name, sizeBytes: size, uploadedById: session.userId },
    select: { id: true },
  });
  await createOriginal(photo.id);
  return Response.json({ id: photo.id }, { status: 201 });
}
