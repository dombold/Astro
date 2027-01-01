import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { zipResponse } from "@/lib/rawZip";
import { getSession } from "@/lib/session";
import { fullName } from "@/lib/skyObjects";

type Ctx = { params: Promise<{ id: string }> };

const DateParam = z.union([z.iso.date(), z.literal("undated")]);

/** An object's raw files from one date (?date=2026-09-08, or "undated") as a zip. */
export async function GET(req: Request, { params }: Ctx) {
  if (!(await getSession())) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const date = DateParam.safeParse(new URL(req.url).searchParams.get("date"));
  if (!date.success) return Response.json({ error: "Invalid date" }, { status: 400 });
  const object = await prisma.skyObject.findUnique({
    where: { id },
    select: {
      key: true,
      name: true,
      photos: {
        where: {
          kind: "RAW",
          completedAt: { not: null },
          takenOn: date.data === "undated" ? null : new Date(`${date.data}T00:00:00Z`),
        },
        orderBy: [{ originalName: "asc" }, { createdAt: "asc" }],
        select: { id: true, originalName: true, sizeBytes: true, createdAt: true },
      },
    },
  });
  if (!object || object.photos.length === 0) return Response.json({ error: "No raw files" }, { status: 404 });
  return zipResponse(`${fullName(object)} ${date.data}`, object.photos);
}
