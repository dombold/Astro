"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { formatBytes } from "@/lib/files";
import { formatDate, plural } from "@/lib/format";
import type { ImportJob, SessionSummary } from "@/lib/seestar";

const POLL_MS = 2000;

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init).catch(() => null);
  const data = await res?.json().catch(() => null);
  if (!res?.ok) throw new Error(res?.status === 401 ? "You've been signed out. Sign in again." : (data?.error ?? "The site couldn't be reached."));
  return data as T;
}

const message = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");

export default function SeestarImport() {
  const [sessions, setSessions] = useState<SessionSummary[]>();
  const [job, setJob] = useState<ImportJob | null>(null);
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(true);

  const fetchSessions = useCallback(
    () =>
      request<{ sessions: SessionSummary[] }>("/api/seestar")
        .then((d) => {
          setSessions(d.sessions);
          setError(undefined);
        })
        .catch((e) => setError(message(e)))
        .finally(() => setLoading(false)),
    [],
  );

  useEffect(() => {
    void fetchSessions();
    request<{ job: ImportJob | null }>("/api/seestar/import")
      .then((d) => setJob(d.job))
      .catch(() => {});
  }, [fetchSessions]);

  const running = job?.state === "running";
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      request<{ job: ImportJob | null }>("/api/seestar/import")
        .then((d) => {
          setJob(d.job);
          if (d.job?.state !== "running") void fetchSessions();
        })
        .catch(() => {}); // a missed update doesn't matter; the next one will do
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [running, fetchSessions]);

  function start(key: string) {
    request<{ job: ImportJob }>("/api/seestar/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key }),
    })
      .then((d) => {
        setJob(d.job);
        setError(undefined);
      })
      .catch((e) => setError(message(e)));
  }

  return (
    <>
      {job && (
        <section aria-label="Import progress" className="mt-8 rounded-md border border-line bg-panel p-4">
          <p role="status">
            {job.state === "running" && (job.totalFiles === 0 ? `Getting ready to import ${job.target}…` : `Importing ${job.target}`)}
            {job.state === "done" && (job.files > 0 ? `${job.target}: ${plural(job.files, "file")} imported.` : `${job.target}: nothing new to import.`)}
            {job.state === "failed" && <span className="text-torch-bright">{job.error}</span>}
          </p>
          {running && job.totalFiles > 0 && (
            <>
              <progress value={job.bytes} max={job.totalBytes} aria-label={`Importing ${job.target}`} className="my-2 block h-1.5 w-full" />
              <p className="text-dim tabular-nums">
                {job.files} of {plural(job.totalFiles, "file")}, {formatBytes(job.bytes)} of {formatBytes(job.totalBytes)}. You can leave this
                page, but keep the telescope switched on.
              </p>
            </>
          )}
          {job.shootId && (
            <Link href={`/shoots/${job.shootId}`} className="link inline-flex min-h-11 items-center">
              Open the shoot
            </Link>
          )}
        </section>
      )}

      <div className="mt-8">
        {error && (
          <p role="alert" className="mb-4 text-torch-bright">
            {error}
          </p>
        )}
        {loading && <p className="text-dim">Looking on the telescope…</p>}
        {!loading && !error && sessions?.length === 0 && (
          <p className="max-w-prose text-dim">
            There are no photos on the telescope. To keep every frame for stacking, turn on saving individual frames in the Seestar app before imaging.
          </p>
        )}
        {sessions && sessions.length > 0 && (
          <ul className="divide-y divide-line border-y border-line">
            {sessions.map((s) => (
              <li key={s.key} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4">
                <div className="min-w-0 flex-1 basis-56">
                  <h2 className="text-xl wrap-anywhere">{s.target}</h2>
                  <p className="text-dim">
                    {formatDate(new Date(s.date))}, {plural(s.files, "file")}, {formatBytes(s.bytes)}
                    {s.newFiles === 0 && ", imported"}
                  </p>
                </div>
                {s.shootId && (
                  <Link href={`/shoots/${s.shootId}`} className="link inline-flex min-h-11 items-center">
                    Open the shoot
                  </Link>
                )}
                {s.newFiles > 0 && (
                  <button
                    type="button"
                    disabled={running}
                    className="btn"
                    onClick={() => start(s.key)}
                    aria-label={`Import ${s.target}, ${formatDate(new Date(s.date))}`}
                  >
                    {s.shootId ? `Import ${s.newFiles} more` : "Import"}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        {!loading && (
          <button
            type="button"
            className="btn mt-6"
            onClick={() => {
              setLoading(true);
              void fetchSessions();
            }}
          >
            Check again
          </button>
        )}
      </div>
    </>
  );
}
