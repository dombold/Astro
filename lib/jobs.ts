// Long copies that run in the background: one import and one backup at a time, tracked in memory.
// The app runs as a single process. If it restarts half-way, starting the job again carries on.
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

type Slot = "import" | "backup";

/** A problem worth showing to the user as it is. */
export class UserError extends Error {}

const store = globalThis as unknown as { astroJobs?: Partial<Record<Slot, Job>> };

/** The running job, or the last one. */
export const currentJob = (slot: Slot): Job | null => store.astroJobs?.[slot] ?? null;

/** Starts the work and returns straight away. Follow it with currentJob. */
export function startJob(slot: Slot, label: string, objectId: string | null, work: (job: Job) => Promise<void>): Job {
  if (currentJob(slot)?.state === "running") throw new UserError("Another copy is still running. Try again when it's finished.");
  const job: Job = { label, state: "running", files: 0, totalFiles: 0, bytes: 0, totalBytes: 0, objectId };
  (store.astroJobs ??= {})[slot] = job;
  work(job).then(
    () => {
      job.state = "done";
    },
    (e) => {
      console.error(`${slot} failed:`, e);
      job.error = e instanceof UserError ? e.message : "Something went wrong. Start it again to carry on.";
      job.state = "failed";
    },
  );
  return job;
}
