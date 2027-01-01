// Sorts the files on a Seestar into imaging sessions. Pure.
// The telescope keeps "MyWorks/M 8/" (stacked images) and "MyWorks/M 8_sub/" (single frames).
// A folder gathers every night spent on a target, so sessions are split where there's a long gap.

/** One line of `rclone lsjson`. */
export type ListedFile = { Path: string; Name: string; Size: number; ModTime: string };

export type SessionFile = { path: string; name: string; size: number };

export type SeestarSession = {
  /** Stable while files are added, so a later import finds the same shoot. */
  key: string;
  target: string;
  /** The date it began, e.g. "2026-09-08", in the telescope's own time. */
  date: string;
  files: SessionFile[];
};

const GAP_MS = 6 * 60 * 60 * 1000;
/** FITS files are always a whole number of these blocks; anything else is still being written. */
const FITS_BLOCK = 2880;

/** When a frame was taken, as the telescope's clock showed it (held as if it were UTC). */
function capturedAt(file: ListedFile): number {
  const m = /(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})/.exec(file.Name);
  const fromName = m ? Date.parse(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}Z`) : NaN;
  return Number.isNaN(fromName) ? Date.parse(`${file.ModTime.slice(0, 19)}Z`) : fromName;
}

/** Newest first. Only complete FITS files count. */
export function findSessions(listing: ListedFile[]): SeestarSession[] {
  const byTarget = new Map<string, { at: number; file: SessionFile }[]>();
  for (const f of listing) {
    const slash = f.Path.indexOf("/");
    if (slash < 1 || !/\.fits?$/i.test(f.Name) || f.Size <= 0 || f.Size % FITS_BLOCK !== 0) continue;
    const at = capturedAt(f);
    if (Number.isNaN(at)) continue;
    const target = f.Path.slice(0, slash).replace(/_sub$/i, "").replace(/_/g, " ").trim();
    const files = byTarget.get(target) ?? [];
    files.push({ at, file: { path: f.Path, name: f.Name, size: f.Size } });
    byTarget.set(target, files);
  }

  const sessions: (SeestarSession & { start: number })[] = [];
  for (const [target, files] of byTarget) {
    files.sort((a, b) => a.at - b.at || a.file.path.localeCompare(b.file.path));
    let previous = -Infinity;
    for (const { at, file } of files) {
      if (at - previous > GAP_MS) {
        const start = new Date(at).toISOString();
        sessions.push({ key: `${target}|${start.slice(0, 19)}`, target, date: start.slice(0, 10), files: [], start: at });
      }
      sessions[sessions.length - 1].files.push(file);
      previous = at;
    }
  }
  sessions.sort((a, b) => b.start - a.start);
  return sessions.map(({ key, target, date, files }) => ({ key, target, date, files }));
}
