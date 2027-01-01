import { z } from "zod";
import { uploadProblem } from "@/lib/files";
import { findOrCreateObject } from "@/lib/findObject";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { parseDate, parseObject } from "@/lib/skyObjects";
import { createOriginal } from "@/lib/storage";
import { removeStalledUploads } from "@/lib/stalledUploads";

const Body = z.object({
  // Neither: a final image for the gallery, whose object is worked out from the file name.
  shootId: z.string().min(1).max(50).optional(),
  objectId: z.string().min(1).max(50).optional(),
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

  let { objectId } = parsed.data;
  if (shootId && objectId) return Response.json({ error: "Invalid upload" }, { status: 400 });
  if (shootId) {
    const shoot = await prisma.shoot.findUnique({ where: { id: shootId }, select: { id: true } });
    if (!shoot) return Response.json({ error: "Shoot not found" }, { status: 404 });
  } else if (objectId) {
    const object = await prisma.skyObject.findUnique({ where: { id: objectId }, select: { id: true } });
    if (!object) return Response.json({ error: "Object not found" }, { status: 404 });
  } else {
    const object = kind === "FINISHED" ? parseObject(name) : null;
    if (!object) {
      return Response.json({ error: "Start the file name with its M or NGC number and name, e.g. M8_Lagoon-Nebula." }, { status: 400 });
    }
    objectId = await findOrCreateObject(object);
  }

  await removeStalledUploads({}, ABANDONED_AFTER_MS);
  const photo = await prisma.photo.create({
    data: { shootId, objectId, takenOn: parseDate(name), kind, originalName: name, sizeBytes: size, uploadedById: session.userId },
    select: { id: true },
  });
  await createOriginal(photo.id);
  return Response.json({ id: photo.id }, { status: 201 });
}
