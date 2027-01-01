import { prisma } from "@/lib/prisma";
import { zipResponse } from "@/lib/rawZip";
import { getSession } from "@/lib/session";

type Ctx = { params: Promise<{ id: string }> };

/** Every raw file of a shoot as one zip. */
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
  return zipResponse(`${shoot.title} - raw files`, shoot.photos);
}
