import "server-only";
import { prisma } from "@/lib/prisma";
import { deleteFiles } from "@/lib/storage";

/** Removes uploads that never finished (e.g. a closed tab) and have had no data for a while. */
export async function removeStalledUploads(where: { shootId?: string }, idleMs: number) {
  const stalled = { ...where, completedAt: null, updatedAt: { lt: new Date(Date.now() - idleMs) } };
  for (const { id } of await prisma.photo.findMany({ where: stalled, select: { id: true } })) {
    const { count } = await prisma.photo.deleteMany({ where: { ...stalled, id } });
    if (count > 0) await deleteFiles(id);
  }
}
