import type { Metadata } from "next";
import Link from "next/link";
import { formatDate, plural } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: "Shoots" };

export default async function ShootsPage() {
  await requireSession();
  const [shoots, counts] = await Promise.all([
    prisma.shoot.findMany({
      orderBy: [{ takenOn: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
      select: {
        id: true,
        title: true,
        takenOn: true,
        createdBy: { select: { name: true } },
        photos: {
          where: { kind: "FINISHED", completedAt: { not: null }, previewWidth: { not: null } },
          orderBy: { completedAt: "desc" },
          take: 1,
          select: { id: true },
        },
      },
    }),
    prisma.photo.groupBy({ by: ["shootId", "kind"], where: { completedAt: { not: null } }, _count: true }),
  ]);
  const count = (shootId: string, kind: "FINISHED" | "RAW") =>
    counts.find((c) => c.shootId === shootId && c.kind === kind)?._count ?? 0;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-4xl">Shoots</h1>
        <div className="flex flex-wrap gap-3">
          {process.env.SEESTAR_REMOTE && (
            <Link href="/shoots/import" className="btn">
              Import from Seestar
            </Link>
          )}
          <Link href="/shoots/new" className="btn btn-primary">
            New shoot
          </Link>
        </div>
      </div>
      {shoots.length === 0 ? (
        <p className="mt-8 max-w-prose text-dim">
          Nothing here yet. Create a shoot for a target or a night out, then add your finished shots and raw files to it.
        </p>
      ) : (
        <ul className="mt-8 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {shoots.map((s, i) => (
            <li key={s.id}>
              <Link href={`/shoots/${s.id}`} className="block rounded-sm active:opacity-80">
                <div className="cover-frame aspect-[3/2] overflow-hidden rounded-sm bg-panel">
                  {s.photos[0] ? (
                    // eslint-disable-next-line @next/next/no-img-element -- private, already resized
                    <img
                      src={`/api/photos/${s.photos[0].id}/preview?size=thumb`}
                      alt=""
                      loading={i < 3 ? "eager" : "lazy"}
                      className="cover size-full object-cover"
                    />
                  ) : (
                    <div className="grid size-full place-items-center text-dim">No finished shot yet</div>
                  )}
                </div>
                <h2 className="mt-3 text-xl leading-snug wrap-anywhere">{s.title}</h2>
                <p className="text-dim">
                  {s.createdBy.name}
                  {s.takenOn && `, ${formatDate(s.takenOn)}`}
                </p>
                <p className="text-dim">
                  {plural(count(s.id, "FINISHED"), "finished shot")}, {plural(count(s.id, "RAW"), "raw file")}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
