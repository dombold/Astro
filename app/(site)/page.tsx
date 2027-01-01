import type { Metadata } from "next";
import Link from "next/link";
import FinishedShot from "@/components/FinishedShot";
import ObjectHeading from "@/components/ObjectHeading";
import Search, { Found } from "@/components/Search";
import Uploader from "@/components/Uploader";
import { formatDate } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { compareObjects, fullName } from "@/lib/skyObjects";

export const metadata: Metadata = { title: "Gallery" };

export default async function GalleryPage() {
  const session = await requireSession();
  const done = { completedAt: { not: null } };
  const objects = await prisma.skyObject.findMany({
    where: { photos: { some: { kind: "FINISHED", ...done } } },
    select: {
      id: true,
      key: true,
      name: true,
      photos: {
        where: { kind: "FINISHED", ...done },
        orderBy: [{ takenOn: { sort: "desc", nulls: "last" } }, { originalName: "asc" }],
        include: { uploadedBy: { select: { name: true } } },
      },
      _count: { select: { photos: { where: { kind: "RAW", ...done } } } },
    },
  });
  objects.sort(compareObjects);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-4xl">Gallery</h1>
        <a href="#add" className="btn">
          Add your images
        </a>
      </div>
      <Search
        label="Search the gallery"
        placeholder="M 8, Lagoon or September 2026"
        noun="image"
        entries={objects.flatMap((o) =>
          o.photos.map((p) => ({
            id: p.id,
            text: [fullName(o), p.originalName, p.uploadedBy.name, p.takenOn && formatDate(p.takenOn)].join(" "),
          })),
        )}
      >
        {objects.map((o) => (
          <Found key={o.id} ids={o.photos.map((p) => p.id)}>
            <section aria-labelledby={o.id} className="mt-12">
              <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6">
                <h2 id={o.id} className="text-2xl wrap-anywhere">
                  <ObjectHeading object={o} />
                </h2>
                {o._count.photos > 0 && (
                  <Link href={`/shoots/${o.id}`} className="link inline-flex min-h-11 items-center" aria-label={`Shoots of ${fullName(o)}`}>
                    Shoots
                  </Link>
                )}
              </div>
              <ul className="grid grid-cols-2 items-start gap-x-3 gap-y-6 sm:gap-6 lg:grid-cols-3">
                {o.photos.map((p) => (
                  <Found key={p.id} ids={[p.id]}>
                    <FinishedShot photo={p} isOwn={p.uploadedById === session.userId} />
                  </Found>
                ))}
              </ul>
            </section>
          </Found>
        ))}
      </Search>
      <section aria-labelledby="add" className="mt-16">
        <h2 id="add" className="text-2xl">
          Add to the gallery
        </h2>
        <p className="mb-4 mt-1 max-w-prose text-dim">
          Images are grouped by the start of their file name, such as M8_Lagoon-Nebula_18092026.jpg.
        </p>
        <Uploader kind="FINISHED" />
      </section>
    </>
  );
}
