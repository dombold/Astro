"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { deletePhoto } from "@/app/actions";
import { CHUNK_BYTES, EXTENSIONS, type Kind, formatBytes, uploadProblem } from "@/lib/files";

type Item = { key: number; file: File; sent: number; status: "waiting" | "sending" | "done" | "failed"; error?: string };

const RETRY_DELAYS_MS = [1000, 3000, 8000, 20000, 40000];
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** An error that trying again won't fix. */
class UploadError extends Error {}

async function readJson(res: Response) {
  return (await res.json().catch(() => ({}))) as { id?: string; error?: string; received?: number; done?: boolean };
}

const signedOut = "You've been signed out. Sign in again, then retry.";

/** Where the files go. Empty: the gallery, by object according to each file name. */
type Target = { shootId?: string; objectId?: string };

async function upload(target: Target, kind: Kind, file: File, onProgress: (sent: number) => void) {
  const start = await fetch("/api/uploads", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...target, kind, name: file.name, size: file.size }),
  });
  const { id, error } = await readJson(start);
  if (!start.ok || !id) throw new UploadError(start.status === 401 ? signedOut : (error ?? "The server couldn't start the upload."));

  try {
    let offset = 0;
    let failures = 0;
    for (;;) {
      let problem = "The connection dropped.";
      try {
        const res = await fetch(`/api/uploads/${id}?offset=${offset}`, {
          method: "PUT",
          headers: { "Content-Type": "application/octet-stream" },
          body: file.slice(offset, offset + CHUNK_BYTES),
        });
        const data = await readJson(res);
        if (res.ok && data.received !== undefined) {
          failures = 0;
          offset = data.received;
          onProgress(offset);
          if (data.done) return;
          continue;
        }
        if (res.status === 409 && data.received !== undefined) offset = data.received;
        else if (res.status >= 400 && res.status < 500) {
          throw new UploadError(res.status === 401 ? signedOut : (data.error ?? "The server refused the upload."));
        }
        problem = "The server had a problem.";
      } catch (e) {
        if (e instanceof UploadError) throw e;
      }
      if (failures >= RETRY_DELAYS_MS.length) throw new UploadError(problem);
      await wait(RETRY_DELAYS_MS[failures++]);
    }
  } catch (e) {
    await deletePhoto(id).catch(() => {}); // otherwise the server clears it up later
    throw e;
  }
}

export default function Uploader({ shootId, objectId, kind }: Target & { kind: Kind }) {
  const router = useRouter();
  const [items, setItems] = useState<Item[]>([]);
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const queue = useRef<Item[]>([]);
  const running = useRef(false);
  const nextKey = useRef(0);

  const busy = items.some((i) => i.status === "waiting" || i.status === "sending");
  useEffect(() => {
    if (!busy) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy]);

  const patch = (key: number, change: Partial<Item>) =>
    setItems((list) => list.map((i) => (i.key === key ? { ...i, ...change } : i)));

  async function run() {
    if (running.current) return;
    running.current = true;
    for (let item = queue.current.shift(); item; item = queue.current.shift()) {
      const { key, file } = item;
      patch(key, { status: "sending", sent: 0, error: undefined });
      try {
        await upload({ shootId, objectId }, kind, file, (sent) => patch(key, { sent }));
        patch(key, { status: "done" });
        // With hundreds of raw files, show them as they arrive in batches rather than one by one.
        if (kind === "FINISHED" || queue.current.length % 20 === 0) router.refresh();
      } catch (e) {
        patch(key, { status: "failed", error: e instanceof UploadError ? e.message : "The connection dropped." });
      }
    }
    running.current = false;
    router.refresh();
  }

  function add(files: FileList) {
    const added = Array.from(files, (file): Item => {
      const error = uploadProblem(kind, file.name, file.size);
      return { key: nextKey.current++, file, sent: 0, status: error ? "failed" : "waiting", error: error ?? undefined };
    });
    setItems((list) => [...list.filter((i) => i.status !== "done"), ...added]);
    queue.current.push(...added.filter((i) => i.status === "waiting"));
    void run();
  }

  function retry(item: Item) {
    patch(item.key, { status: "waiting", error: undefined });
    queue.current.push(item);
    void run();
  }

  const done = items.filter((i) => i.status === "done").length;
  const failed = items.filter((i) => i.status === "failed").length;

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        add(e.dataTransfer.files);
      }}
      className={`rounded-md border border-dashed p-4 ${dragging ? "border-torch bg-raised" : "border-field"}`}
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <input
          ref={input}
          type="file"
          multiple
          hidden
          aria-label={kind === "RAW" ? "Raw files" : "Finished shots"}
          accept={EXTENSIONS[kind].map((e) => `.${e}`).join(",")}
          onChange={(e) => {
            if (e.target.files) add(e.target.files);
            e.target.value = "";
          }}
        />
        <button type="button" className="btn" onClick={() => input.current?.click()}>
          {kind === "RAW" ? "Add raw files" : "Add finished shots"}
        </button>
        <p className="text-dim">
          {kind === "RAW" ? "Camera raws, FITS, XISF, TIFF, SER, AVI or ZIP" : "JPG, PNG, WebP, AVIF or TIFF"}
          <span className="hidden sm:inline">. You can drop files here too.</span>
        </p>
      </div>
      <p role="status" className="sr-only">
        {items.length > 0 && !busy && `${done} uploaded${failed ? `, ${failed} failed` : ""}.`}
      </p>
      {items.length > 0 && (
        <ul className="mt-4 max-h-80 space-y-3 overflow-y-auto">
          {items.map((i) => (
            <li key={i.key}>
              <div className="flex flex-wrap items-baseline gap-x-3">
                <span className="min-w-0 flex-1 truncate">{i.file.name}</span>
                <span className="text-dim tabular-nums">
                  {i.status === "waiting" && "Waiting"}
                  {i.status === "sending" &&
                    (i.sent >= i.file.size ? "Finishing…" : `${formatBytes(i.sent)} of ${formatBytes(i.file.size)}`)}
                  {i.status === "done" && "Uploaded"}
                </span>
                {i.status === "failed" && !uploadProblem(kind, i.file.name, i.file.size) && (
                  <button type="button" className="link min-h-11" onClick={() => retry(i)} aria-label={`Retry ${i.file.name}`}>
                    Retry
                  </button>
                )}
              </div>
              {i.status === "sending" && (
                <progress value={i.sent} max={i.file.size} aria-label={`Uploading ${i.file.name}`} className="block h-1.5 w-full" />
              )}
              {i.error && <p className="text-torch-bright">{i.error}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
