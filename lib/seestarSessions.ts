// Sorts the files on a Seestar into imaging sessions. Pure.
// The telescope keeps "MyWorks/M 8/" (stacked images), "MyWorks/M 8_sub/" (single frames) and
// "MyWorks/Scenery_photo/" (ordinary photos, e.g. "2027-01-01-203353-Scenery.jpg").
// JPGs become finished shots, apart from thumbnails ("..._thn.jpg") and the previews of single frames.
// A folder gathers every night spent on a target, so sessions are split where there's a long gap.

import type { Kind } from "@/lib/files";

/** One line of `rclone lsjson`. */
export type ListedFile = { Path: string; Name: string; Size: number; ModTime: string };

export type SessionFile = { path: string; name: string; size: number; kind: Kind };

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
/** A JPG's size doesn't show whether it's complete, so one saved this recently has to wait. */
const SETTLE_MS = 20 * 1000;

/** What the file should be imported as, or null to leave it out. */
function kindOf(file: ListedFile, folder: string, now: number): Kind | null {
  if (file.Size <= 0) return null;
  if (/\.fits?$/i.test(file.Name)) return file.Size % FITS_BLOCK === 0 ? "RAW" : null;
  if (!/\.jpe?g$/i.test(file.Name) || /_thn\.jpe?g$/i.test(file.Name) || /_sub$/i.test(folder)) return null;
  return Math.abs(now - Date.parse(file.ModTime)) < SETTLE_MS ? null : "FINISHED";
}

/** When a frame was taken, as the telescope's clock showed it (held as if it were UTC). */
function capturedAt(file: ListedFile): number {
  const m = /(\d{4})-?(\d{2})-?(\d{2})-(\d{2})(\d{2})(\d{2})/.exec(file.Name);
  const fromName = m ? Date.parse(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}Z`) : NaN;
  return Number.isNaN(fromName) ? Date.parse(`${file.ModTime.slice(0, 19)}Z`) : fromName;
}

/** Newest first. Files still being written are left out. */
export function findSessions(listing: ListedFile[], now: number): SeestarSession[] {
  const byTarget = new Map<string, { at: number; file: SessionFile }[]>();
  for (const f of listing) {
    const slash = f.Path.indexOf("/");
    if (slash < 1) continue;
    const folder = f.Path.slice(0, slash);
    const kind = kindOf(f, folder, now);
    if (!kind) continue;
    const at = capturedAt(f);
    if (Number.isNaN(at)) continue;
    const target = folder.replace(/_(sub|photo)$/i, "").replace(/_/g, " ").trim();
    const files = byTarget.get(target) ?? [];
    files.push({ at, file: { path: f.Path, name: f.Name, size: f.Size, kind } });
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
