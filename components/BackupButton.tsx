"use client";

import JobProgress from "@/components/JobProgress";
import { useJob } from "@/components/useJob";

/** Copies one object's shoots to the NAS, or every shoot when there's no objectId. */
export default function BackupButton({ objectId, children }: { objectId?: string; children?: React.ReactNode }) {
  const { job, running, error, start } = useJob("/api/backup");
  return (
    <div className="mt-6 space-y-4">
      <div className="flex flex-wrap gap-3">
        {children}
        <button type="button" className="btn" disabled={running} onClick={() => start({ objectId: objectId ?? null })}>
          Backup to NAS
        </button>
      </div>
      {error && (
        <p role="alert" className="text-torch-bright">
          {error}
        </p>
      )}
      {job && (
        <JobProgress
          job={job}
          words={{ doing: "Backing up", done: "copied to the NAS", nothing: "everything is already on the NAS" }}
          hint="You can leave this page."
        />
      )}
    </div>
  );
}
