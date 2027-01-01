"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import JobProgress from "@/components/JobProgress";
import { errorMessage, request, useJob } from "@/components/useJob";
import { formatBytes } from "@/lib/files";
import { formatDate, plural } from "@/lib/format";
import type { SessionSummary } from "@/lib/seestar";

export default function SeestarImport() {
  const [sessions, setSessions] = useState<SessionSummary[]>();
  const [listError, setListError] = useState<string>();
  const [loading, setLoading] = useState(true);

  const fetchSessions = useCallback(() => {
    request<{ sessions: SessionSummary[] }>("/api/seestar")
      .then((d) => {
        setSessions(d.sessions);
        setListError(undefined);
      })
      .catch((e) => setListError(errorMessage(e)))
      .finally(() => setLoading(false));
  }, []);
  useEffect(fetchSessions, [fetchSessions]);

  const { job, running, error: startError, start } = useJob("/api/seestar/import", fetchSessions);
  const error = startError ?? listError;

  return (
    <div className="mt-8 space-y-6">
      {job && (
        <JobProgress
          job={job}
          words={{ doing: "Importing", done: "imported", nothing: "nothing new to import" }}
          hint="You can leave this page, but keep the telescope switched on."
        >
          {job.objectId && (
            <Link href={`/shoots/${job.objectId}`} className="link inline-flex min-h-11 items-center">
              Open the shoot
            </Link>
          )}
        </JobProgress>
      )}
      {error && (
        <p role="alert" className="text-torch-bright">
          {error}
        </p>
      )}
      {loading && <p className="text-dim">Looking on the telescope…</p>}
      {!loading && !listError && sessions?.length === 0 && (
        <p className="max-w-prose text-dim">
          There are no photos on the telescope. To keep every frame for stacking, turn on saving individual frames in the Seestar app before
          imaging.
        </p>
      )}
      {sessions && sessions.length > 0 && (
        <ul className="divide-y divide-line border-y border-line">
          {sessions.map((s) => (
            <li key={s.key} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4">
              <div className="min-w-0 flex-1 basis-56">
                <h2 className="text-xl wrap-anywhere">{s.object}</h2>
                <p className="text-dim">
                  {formatDate(new Date(s.date))}, {plural(s.files, "file")}, {formatBytes(s.bytes)}
                  {s.newFiles === 0 && ", imported"}
                </p>
                {!s.object.toLowerCase().includes(s.target.toLowerCase()) && <p className="text-dim">Called {s.target} on the telescope</p>}
              </div>
              {s.objectId && (
                <Link href={`/shoots/${s.objectId}`} className="link inline-flex min-h-11 items-center">
                  Open the shoot
                </Link>
              )}
              {s.newFiles > 0 && (
                <button
                  type="button"
                  disabled={running}
                  className="btn"
                  onClick={() => start({ key: s.key })}
                  aria-label={`Import ${s.object}, ${formatDate(new Date(s.date))}`}
                >
                  {s.newFiles < s.files ? `Import ${s.newFiles} more` : "Import"}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {!loading && (
        <button
          type="button"
          className="btn"
          onClick={() => {
            setLoading(true);
            fetchSessions();
          }}
        >
          Check again
        </button>
      )}
    </div>
  );
}
