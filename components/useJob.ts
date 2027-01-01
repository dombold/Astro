"use client";

import { useEffect, useState } from "react";
import type { Job } from "@/lib/jobs";

const POLL_MS = 2000;

export async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init).catch(() => null);
  const data = await res?.json().catch(() => null);
  if (!res?.ok) throw new Error(res?.status === 401 ? "You've been signed out. Sign in again." : (data?.error ?? "The site couldn't be reached."));
  return data as T;
}

export const errorMessage = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");

/** Follows a background import. `started` is true once this page has started one or seen one running. */
export function useJob(url: string, onFinish?: () => void) {
  const [job, setJob] = useState<Job | null>(null);
  const [started, setStarted] = useState(false);
  const [error, setError] = useState<string>();
  const running = job?.state === "running";

  useEffect(() => {
    request<{ job: Job | null }>(url)
      .then((d) => {
        setJob(d.job);
        if (d.job?.state === "running") setStarted(true);
      })
      .catch(() => {});
  }, [url]);

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      request<{ job: Job | null }>(url)
        .then((d) => {
          setJob(d.job);
          if (d.job?.state !== "running") onFinish?.();
        })
        .catch(() => {}); // a missed update doesn't matter; the next one will do
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [running, url, onFinish]);

  function start(body: object) {
    setError(undefined);
    request<{ job: Job }>(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      .then((d) => {
        setJob(d.job);
        setStarted(true);
      })
      .catch((e) => setError(errorMessage(e)));
  }

  return { job: started ? job : null, running, error, start };
}
