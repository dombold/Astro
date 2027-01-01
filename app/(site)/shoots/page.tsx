import type { Metadata } from "next";
import Link from "next/link";
import ObjectHeading from "@/components/ObjectHeading";
import ObjectThumb from "@/components/ObjectThumb";
import OpenObjectForm from "@/components/OpenObjectForm";
import Search, { Found } from "@/components/Search";
import { formatBytes } from "@/lib/files";
import { formatDate, plural } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { compareObjects, fullName } from "@/lib/skyObjects";
import { thumbnailPhoto } from "@/lib/thumbnail";

export const metadata: Metadata = { title: "Shoots" };

export default async function ShootsPage() {
  await requireSession();
  const raw = { kind: "RAW" as const, completedAt: { not: null } };
  const [objects, nights, labels] = await Promise.all([
    prisma.skyObject.findMany({
      where: { photos: { some: raw } },
      select: {
        id: true,
        key: true,
        name: true,
        photos: thumbnailPhoto,
      },
    }),
    prisma.photo.groupBy({
      by: ["objectId", "takenOn"],
      where: { ...raw, objectId: { not: null } },
      _count: true,
      _sum: { sizeBytes: true },
    }),
    // The telescope's own names, from "Light_NGC 6530_30.0s_...": it calls M 8 "NGC 6530".
    prisma.$queryRaw<{ objectId: string; label: string }[]>`
      SELECT DISTINCT "objectId", split_part("originalName", '_', 2) AS "label" FROM "Photo"
      WHERE "kind" = 'RAW' AND "completedAt" IS NOT NULL AND "objectId" IS NOT NULL AND "originalName" LIKE 'Light\\_%'`,
  ]);
  objects.sort(compareObjects);

  return (
    <>
      <h1 className="text-4xl">Shoots</h1>
      {process.env.SEESTAR_REMOTE && (
        <Link href="/shoots/import" className="btn btn-primary mt-6">
          Import from Seestar
        </Link>
      )}
      {objects.length === 0 ? (
        <p className="mt-8 text-dim">No shoots yet.</p>
      ) : (
        <Search
          label="Search shoots"
          placeholder="M 8, Lagoon or September 2026"
          noun="shoot"
          entries={objects.map((o) => ({
            id: o.id,
            text: [
              fullName(o),
              ...labels.filter((l) => l.objectId === o.id).map((l) => l.label),
              ...nights.map((n) => n.objectId === o.id && n.takenOn && formatDate(n.takenOn)),
            ]
              .filter(Boolean)
              .join(" "),
          }))}
        >
          <ul className="mt-2 divide-y divide-line border-y border-line">
            {objects.map((o) => {
              const own = nights.filter((n) => n.objectId === o.id);
              const files = own.reduce((sum, n) => sum + n._count, 0);
              const bytes = own.reduce((sum, n) => sum + Number(n._sum.sizeBytes ?? 0), 0);
              return (
                <Found key={o.id} ids={[o.id]}>
                  <li>
                    <Link href={`/shoots/${o.id}`} className="flex items-center gap-4 py-3 hover:bg-panel active:bg-raised sm:gap-6">
                      <ObjectThumb photoId={o.photos[0]?.id} />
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
                </Found>
              );
            })}
          </ul>
        </Search>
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
