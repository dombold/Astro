import type { ReactNode } from "react";
import { formatBytes } from "@/lib/files";
import { plural } from "@/lib/format";
import type { Job } from "@/lib/jobs";

type Props = {
  job: Job;
  /** "Importing M 8", "M 8: 3 files imported.", "M 8: nothing new to import." */
  words: { doing: string; done: string; nothing: string };
  hint: string;
  children?: ReactNode;
};

export default function JobProgress({ job, words, hint, children }: Props) {
  const running = job.state === "running";
  return (
    <section aria-label="Progress" className="rounded-md border border-line bg-panel p-4">
      <p role="status">
        {running && `${words.doing} ${job.label}${job.totalFiles === 0 ? "…" : ""}`}
        {job.state === "done" && `${job.label}: ${job.files > 0 ? `${plural(job.files, "file")} ${words.done}` : words.nothing}.`}
        {job.state === "failed" && <span className="text-torch-bright">{job.error}</span>}
      </p>
      {running && job.totalFiles > 0 && (
        <>
          <progress value={job.bytes} max={job.totalBytes} aria-label={`${words.doing} ${job.label}`} className="my-2 block h-1.5 w-full" />
          <p className="text-dim tabular-nums">
            {job.files} of {plural(job.totalFiles, "file")}, {formatBytes(job.bytes)} of {formatBytes(job.totalBytes)}. {hint}
          </p>
        </>
      )}
      {children}
    </section>
  );
}
