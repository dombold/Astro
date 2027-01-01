import type { Metadata } from "next";
import Link from "next/link";
import ObjectHeading from "@/components/ObjectHeading";
import OpenObjectForm from "@/components/OpenObjectForm";
import { formatBytes } from "@/lib/files";
import { plural } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { compareObjects } from "@/lib/skyObjects";

export const metadata: Metadata = { title: "Raw files" };

export default async function RawFilesPage() {
  await requireSession();
  const raw = { kind: "RAW" as const, completedAt: { not: null } };
  const [objects, nights] = await Promise.all([
    prisma.skyObject.findMany({
      where: { photos: { some: raw } },
      select: {
        id: true,
        key: true,
        name: true,
        // The newest final image, for the thumbnail.
        photos: {
          where: { kind: "FINISHED", completedAt: { not: null }, previewWidth: { not: null } },
          orderBy: [{ takenOn: { sort: "desc", nulls: "last" } }, { originalName: "asc" }],
          take: 1,
          select: { id: true },
        },
      },
    }),
    prisma.photo.groupBy({
      by: ["objectId", "takenOn"],
      where: { ...raw, objectId: { not: null } },
      _count: true,
      _sum: { sizeBytes: true },
    }),
  ]);
  objects.sort(compareObjects);

  return (
    <>
      <h1 className="text-4xl">Raw files</h1>
      {objects.length === 0 ? (
        <p className="mt-8 text-dim">No raw files yet.</p>
      ) : (
        <ul className="mt-8 divide-y divide-line border-y border-line">
          {objects.map((o) => {
            const own = nights.filter((n) => n.objectId === o.id);
            const files = own.reduce((sum, n) => sum + n._count, 0);
            const bytes = own.reduce((sum, n) => sum + Number(n._sum.sizeBytes ?? 0), 0);
            return (
              <li key={o.id}>
                <Link href={`/raw/${o.id}`} className="flex items-center gap-4 py-3 hover:bg-panel active:bg-raised sm:gap-6">
                  <div className="size-20 shrink-0 overflow-hidden rounded-sm bg-panel sm:size-24">
                    {o.photos[0] && (
                      // eslint-disable-next-line @next/next/no-img-element -- private, already resized
                      <img src={`/api/photos/${o.photos[0].id}/preview?size=thumb`} alt="" loading="lazy" className="size-full object-cover" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-xl leading-snug wrap-anywhere">
                      <ObjectHeading object={o} />
                    </h2>
                    <p className="text-dim">
                      {plural(own.length, "date")}, {plural(files, "file")}, {formatBytes(bytes)}
                    </p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <section aria-labelledby="add" className="mt-16">
        <h2 id="add" className="mb-4 text-2xl">
          Add raw files
        </h2>
        <OpenObjectForm />
      </section>
    </>
  );
}
