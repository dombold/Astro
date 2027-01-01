// What can be uploaded, and how sizes are shown. Pure: shared by the browser and the server.
export type Kind = "FINISHED" | "RAW";

/** Must stay below nginx's client_max_body_size and Next's 10 MB proxy body limit. */
export const CHUNK_BYTES = 8 * 1024 * 1024;
export const MAX_FILE_BYTES = 20 * 1024 ** 3;

export const EXTENSIONS: Record<Kind, readonly string[]> = {
  FINISHED: ["jpg", "jpeg", "png", "webp", "avif", "tif", "tiff"],
  RAW: [
    // camera raws
    "cr2", "cr3", "nef", "arw", "dng", "raf", "orf", "rw2", "pef",
    // astro cameras, stacks and video
    "fit", "fits", "fts", "xisf", "tif", "tiff", "ser", "avi",
    // bundles of subs or calibration frames
    "zip",
  ],
};

export function extensionOf(name: string): string {
  return /\.([a-z0-9]+)$/i.exec(name)?.[1].toLowerCase() ?? "";
}

/** Null when the file is fine, otherwise why it can't be uploaded. */
export function uploadProblem(kind: Kind, name: string, size: number): string | null {
  const ext = extensionOf(name);
  if (!EXTENSIONS[kind].includes(ext)) {
    const what = ext ? `.${ext} files` : "Files without an extension";
    return kind === "FINISHED"
      ? `${what} can't be shown as finished shots. Use JPG, PNG, WebP, AVIF or TIFF.`
      : `${what} aren't accepted as raw files.`;
  }
  if (size <= 0) return "This file is empty.";
  if (size > MAX_FILE_BYTES) return "This file is over the 20 GB limit.";
  return null;
}

export function formatBytes(bytes: number): string {
  const units = ["B", "KB", "MB", "GB", "TB"];
  let i = 0;
  let n = bytes;
  while (n >= 1000 && i < units.length - 1) {
    n /= 1000;
    i++;
  }
  return `${n >= 100 || i === 0 ? Math.round(n) : n.toFixed(1)} ${units[i]}`;
}

/** "a.fits" twice in one zip becomes "a.fits" and "a (2).fits". */
export function uniqueNames(names: string[]): string[] {
  const used = new Set<string>();
  return names.map((name) => {
    const dot = name.lastIndexOf(".");
    const [stem, ext] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ""];
    let candidate = name;
    for (let n = 2; used.has(candidate.toLowerCase()); n++) candidate = `${stem} (${n})${ext}`;
    used.add(candidate.toLowerCase());
    return candidate;
  });
}

export type ByteRange = { start: number; end: number };

/** Parses a single-range Range header. Null: send the whole file. "invalid": answer 416. */
export function parseRange(header: string | null, size: number): ByteRange | null | "invalid" {
  const m = header && /^bytes=(\d*)-(\d*)$/.exec(header);
  if (!m || (!m[1] && !m[2])) return null;
  const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  return start > end || start >= size ? "invalid" : { start, end };
}
