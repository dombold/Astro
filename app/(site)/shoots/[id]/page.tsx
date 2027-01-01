import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import BackupButton from "@/components/BackupButton";
import FinishedShot from "@/components/FinishedShot";
import ObjectHeading from "@/components/ObjectHeading";
import ObjectThumb from "@/components/ObjectThumb";
import RawFileList from "@/components/RawFileList";
import Uploader from "@/components/Uploader";
import { formatBytes } from "@/lib/files";
import { formatDate, formatDuration, plural } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { exposureSeconds } from "@/lib/skyObjects";
import { thumbnailPhoto } from "@/lib/thumbnail";

export const metadata: Metadata = { title: "Shoots" };

export default async function ObjectShootsPage({ params }: PageProps<"/shoots/[id]">) {
  const session = await requireSession();
  const { id } = await params;
  const [object, thumbnail] = await Promise.all([
    prisma.skyObject.findUnique({
      where: { id },
      include: {
        photos: {
          where: { kind: "RAW", completedAt: { not: null } },
          orderBy: [{ takenOn: { sort: "desc", nulls: "last" } }, { originalName: "asc" }],
          include: { uploadedBy: { select: { name: true } } },
        },
      },
    }),
    prisma.photo.findFirst({ ...thumbnailPhoto, where: { ...thumbnailPhoto.where, objectId: id } }),
  ]);
  if (!object) notFound();
  const dates = Map.groupBy(object.photos, (p) => p.takenOn?.toISOString().slice(0, 10) ?? "undated");

  return (
    <>
      <Link href="/shoots" className="link inline-flex min-h-11 items-center text-dim">
        All shoots
      </Link>
      <div className="mt-2 flex items-center gap-4 sm:gap-6">
        {thumbnail && <ObjectThumb photoId={thumbnail.id} />}
        <h1 className="min-w-0 text-3xl leading-tight wrap-anywhere sm:text-4xl">
          <ObjectHeading object={object} />
        </h1>
      </div>
      {dates.size > 0 && <BackupButton objectId={id} />}
      {dates.size === 0 && <p className="mt-6 text-dim">No files yet. Add some below.</p>}
      {[...dates].map(([date, files]) => {
        const label = files[0].takenOn ? formatDate(files[0].takenOn) : "No date in the file name";
        const bytes = files.reduce((sum, p) => sum + Number(p.sizeBytes), 0);
        const seconds = files.reduce((sum, p) => sum + (exposureSeconds(p.originalName) ?? 0), 0);
        const pictures = files.filter((p) => p.previewWidth);
        return (
          <section key={date} aria-labelledby={`d-${date}`} className="mt-10">
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
              <div>
                <h2 id={`d-${date}`} className="text-2xl">
                  {label}
                </h2>
                <p className="text-dim">
                  {plural(files.length, "file")}, {formatBytes(bytes)}
                  {seconds >= 60 && `, ${formatDuration(seconds)} of exposure`}
                </p>
              </div>
              <a href={`/api/objects/${id}/raws?date=${date}`} download className="btn btn-primary" aria-label={`Download ${label} as ZIP`}>
                Download ZIP
              </a>
            </div>
            {pictures.length > 0 && (
              <ul className="mt-4 grid items-start gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {pictures.map((p) => (
                  <FinishedShot key={p.id} photo={p} isOwn={p.uploadedById === session.userId} />
                ))}
              </ul>
            )}
            <details className="mt-3">
              <summary className="min-h-11 py-2 text-dim hover:text-bone active:text-torch">Show the files</summary>
              <RawFileList files={files} userId={session.userId} />
            </details>
          </section>
        );
      })}
      <section aria-labelledby="add" className="mt-16">
        <h2 id="add" className="text-2xl">
          Add raw files
        </h2>
        <p className="mb-4 mt-1 text-dim">Files are grouped by the date in their name.</p>
        <Uploader objectId={id} kind="RAW" />
      </section>
    </>
  );
}
