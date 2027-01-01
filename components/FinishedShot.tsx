import DeleteButton from "@/components/DeleteButton";
import PhotoViewer from "@/components/PhotoViewer";
import { formatBytes } from "@/lib/files";
import { formatDate } from "@/lib/format";

type Props = {
  photo: {
    id: string;
    originalName: string;
    sizeBytes: bigint;
    previewWidth: number | null;
    previewHeight: number | null;
    takenOn: Date | null;
    uploadedBy: { name: string };
  };
  /** Uploaded by the viewer, who can then delete it. */
  isOwn: boolean;
  className?: string;
};

export default function FinishedShot({ photo: p, isOwn, className }: Props) {
  return (
    <li className={className}>
      {p.previewWidth && p.previewHeight ? (
        <PhotoViewer id={p.id} name={p.originalName} width={p.previewWidth} height={p.previewHeight} />
      ) : (
        <div className="grid aspect-[3/2] place-items-center rounded-sm bg-panel p-4 text-center text-dim">
          No preview for this file. You can still download it.
        </div>
      )}
      <p className="mt-2 text-sm wrap-anywhere sm:text-base">{p.originalName}</p>
      <div className="flex flex-wrap items-center gap-x-4 text-sm text-dim sm:text-base">
        <span>
          {p.takenOn && `${formatDate(p.takenOn)}, `}
          {p.uploadedBy.name}, {formatBytes(Number(p.sizeBytes))}
        </span>
        <a
          href={`/api/photos/${p.id}/original`}
          download
          aria-label={`Download ${p.originalName}`}
          className="link inline-flex min-h-11 items-center text-bone"
        >
          Download
        </a>
        {isOwn && <DeleteButton id={p.id} name={p.originalName} />}
      </div>
    </li>
  );
}
