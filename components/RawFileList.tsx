import DeleteButton from "@/components/DeleteButton";
import { formatBytes } from "@/lib/files";

type RawFile = { id: string; originalName: string; sizeBytes: bigint; uploadedById: string; uploadedBy: { name: string } };

export default function RawFileList({ files, userId }: { files: RawFile[]; userId: string }) {
  return (
    <ul className="divide-y divide-line border-y border-line">
      {files.map((p) => (
        <li key={p.id} className="flex flex-wrap items-center gap-x-6 py-1.5">
          <span className="min-w-0 flex-1 basis-full wrap-anywhere sm:basis-0">{p.originalName}</span>
          <span className="w-24 text-dim">{p.uploadedBy.name}</span>
          <span className="w-20 text-dim tabular-nums sm:text-right">{formatBytes(Number(p.sizeBytes))}</span>
          <span className="ml-auto flex items-center gap-4 sm:w-40">
            <a
              href={`/api/photos/${p.id}/original`}
              download
              aria-label={`Download ${p.originalName}`}
              className="link inline-flex min-h-11 items-center"
            >
              Download
            </a>
            {p.uploadedById === userId && <DeleteButton what="photo" id={p.id} name={p.originalName} />}
          </span>
        </li>
      ))}
    </ul>
  );
}
