import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import DeleteButton from "@/components/DeleteButton";
import PhotoViewer from "@/components/PhotoViewer";
import Uploader from "@/components/Uploader";
import { formatBytes } from "@/lib/files";
import { formatDate, plural } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: "Shoot" };

export default async function ShootPage({ params }: PageProps<"/shoots/[id]">) {
  const session = await requireSession();
  const { id } = await params;
  const shoot = await prisma.shoot.findUnique({
    where: { id },
    include: {
      createdBy: { select: { name: true } },
      photos: {
        where: { completedAt: { not: null } },
        orderBy: [{ originalName: "asc" }, { createdAt: "asc" }],
        include: { uploadedBy: { select: { name: true } } },
      },
    },
  });
  if (!shoot) notFound();

  const finished = shoot.photos.filter((p) => p.kind === "FINISHED");
  const raws = shoot.photos.filter((p) => p.kind === "RAW");
  const rawBytes = raws.reduce((sum, p) => sum + Number(p.sizeBytes), 0);
  const isOwner = shoot.createdById === session.userId;

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-4">
        <div className="min-w-0">
          <h1 className="text-4xl leading-tight wrap-anywhere sm:text-5xl">{shoot.title}</h1>
          <p className="mt-2 text-dim">
            {shoot.createdBy.name}
            {shoot.takenOn && `, ${formatDate(shoot.takenOn)}`}
          </p>
        </div>
        {isOwner && (
          <div className="flex flex-wrap items-center gap-4">
            <Link href={`/shoots/${id}/edit`} className="btn">
              Edit details
            </Link>
            {shoot.photos.length === 0 && <DeleteButton what="shoot" id={id} name={shoot.title} />}
          </div>
        )}
      </div>
      {(shoot.equipment || shoot.notes) && (
        <div className="mt-6 max-w-prose space-y-3 wrap-anywhere">
          {shoot.equipment && <p>{shoot.equipment}</p>}
          {shoot.notes && <p className="whitespace-pre-line text-dim">{shoot.notes}</p>}
        </div>
      )}

      <section aria-labelledby="finished" className="mt-12">
        <h2 id="finished" className="mb-4 text-2xl">
          Finished shots
        </h2>
        {finished.length > 0 && (
          <ul className={`mb-6 grid items-start gap-6 ${finished.length > 1 ? "sm:grid-cols-2" : ""} ${finished.length > 2 ? "lg:grid-cols-3" : ""}`}>
            {finished.map((p) => (
              <li key={p.id} className={finished.length === 1 ? "max-w-4xl" : ""}>
                {p.previewWidth && p.previewHeight ? (
                  <PhotoViewer id={p.id} name={p.originalName} width={p.previewWidth} height={p.previewHeight} />
                ) : (
                  <div className="grid aspect-[3/2] place-items-center rounded-sm bg-panel p-4 text-center text-dim">
                    No preview for this file. You can still download it.
                  </div>
                )}
                <p className="mt-2 wrap-anywhere">{p.originalName}</p>
                <div className="flex flex-wrap items-center gap-x-4 text-dim">
                  <span>
                    {p.uploadedBy.name}, {formatBytes(Number(p.sizeBytes))}
                  </span>
                  <a href={`/api/photos/${p.id}/original`} download aria-label={`Download ${p.originalName}`} className="link inline-flex min-h-11 items-center text-bone">
                    Download
                  </a>
                  {p.uploadedById === session.userId && <DeleteButton what="photo" id={p.id} name={p.originalName} />}
                </div>
              </li>
            ))}
          </ul>
        )}
        <Uploader shootId={id} kind="FINISHED" />
      </section>

      <section aria-labelledby="raw" className="mt-14">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <div>
            <h2 id="raw" className="text-2xl">
              Raw files
            </h2>
            {raws.length > 0 && (
              <p className="text-dim">
                {plural(raws.length, "file")}, {formatBytes(rawBytes)}
              </p>
            )}
          </div>
          {raws.length > 1 && (
            <a href={`/api/shoots/${id}/raws`} download className="btn">
              Download all as ZIP
            </a>
          )}
        </div>
        {raws.length > 0 && (
          <ul className="mb-6 divide-y divide-line border-y border-line">
            {raws.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-x-6 py-1.5">
                <span className="min-w-0 flex-1 basis-full wrap-anywhere sm:basis-0">{p.originalName}</span>
                <span className="w-24 text-dim">{p.uploadedBy.name}</span>
                <span className="w-20 text-dim tabular-nums sm:text-right">{formatBytes(Number(p.sizeBytes))}</span>
                <span className="ml-auto flex items-center gap-4 sm:w-40">
                  <a href={`/api/photos/${p.id}/original`} download aria-label={`Download ${p.originalName}`} className="link inline-flex min-h-11 items-center">
                    Download
                  </a>
                  {p.uploadedById === session.userId && <DeleteButton what="photo" id={p.id} name={p.originalName} />}
                </span>
              </li>
            ))}
          </ul>
        )}
        <Uploader shootId={id} kind="RAW" />
      </section>
    </>
  );
}
