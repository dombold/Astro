/** Prisma arguments for an object's thumbnail: its newest final image that has a preview,
 *  or failing that a picture straight from the telescope. */
export const thumbnailPhoto = {
  where: { completedAt: { not: null }, previewWidth: { not: null } },
  orderBy: [{ kind: "asc" as const }, { takenOn: { sort: "desc" as const, nulls: "last" as const } }, { originalName: "asc" as const }],
  take: 1,
  select: { id: true },
};
