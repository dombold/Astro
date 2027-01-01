// The telescope import, which runs in the background: one at a time, tracked in memory.
// The app runs as a single process. If it restarts half-way, importing again carries on.
import "server-only";

export type Job = {
  label: string;
  state: "running" | "done" | "failed";
  /** Files and bytes copied so far, of those that were missing when it began. */
  files: number;
  totalFiles: number;
  bytes: number;
  totalBytes: number;
  objectId: string | null;
  error?: string;
};

/** A problem worth showing to the user as it is. */
export class UserError extends Error {}

const store = globalThis as unknown as { astroJob?: Job };

/** The running job, or the last one. */
export const currentJob = (): Job | null => store.astroJob ?? null;

/** Starts the work and returns straight away. Follow it with currentJob. */
export function startJob(label: string, work: (job: Job) => Promise<void>): Job {
  if (currentJob()?.state === "running") throw new UserError("Another import is still running. Try again when it's finished.");
  const job: Job = { label, state: "running", files: 0, totalFiles: 0, bytes: 0, totalBytes: 0, objectId: null };
  store.astroJob = job;
  work(job).then(
    () => {
      job.state = "done";
    },
    (e) => {
      console.error("Import failed:", e);
      job.error = e instanceof UserError ? e.message : "Something went wrong. Import again to carry on.";
      job.state = "failed";
    },
  );
  return job;
}
