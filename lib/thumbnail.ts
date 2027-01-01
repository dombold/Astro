/** Prisma arguments for an object's thumbnail: its newest final image that has a preview. */
export const thumbnailPhoto = {
  where: { kind: "FINISHED" as const, completedAt: { not: null }, previewWidth: { not: null } },
  orderBy: [{ takenOn: { sort: "desc" as const, nulls: "last" as const } }, { originalName: "asc" as const }],
  take: 1,
  select: { id: true },
};
