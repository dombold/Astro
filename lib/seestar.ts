// Reads a Seestar telescope's shared folder with rclone, and imports sessions as shoots.
// Only ever lists and reads: nothing on the telescope is changed.
import "server-only";
import { execFile, spawn } from "node:child_process";
import { createWriteStream } from "node:fs";
import { mkdir, statfs } from "node:fs/promises";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { promisify } from "node:util";
import { prisma } from "@/lib/prisma";
import { type ListedFile, type SeestarSession, type SessionFile, findSessions } from "@/lib/seestarSessions";
import { fullName, parseDate, parseObject } from "@/lib/skyObjects";
import { deleteFiles, makePreviews, originalPath } from "@/lib/storage";

const run = promisify(execFile);

const KEEP_FREE_BYTES = 20 * 1024 ** 3;
const RCLONE_FLAGS = ["--config", "/dev/null", "--contimeout", "8s", "--timeout", "30s", "--low-level-retries", "3", "--retries", "1"];

/** A problem worth showing to the user as it is. */
export class SeestarError extends Error {}

function settings() {
  const remote = process.env.SEESTAR_REMOTE;
  const rclone = process.env.RCLONE_PATH;
  if (!remote || !rclone) throw new SeestarError("Importing from a Seestar isn't set up on this site.");
  // rclone gets none of this app's environment, so none of its secrets.
  return { remote, rclone, env: { PATH: "/usr/bin:/bin", HOME: "/nonexistent" } as unknown as NodeJS.ProcessEnv };
}

async function listSessions(): Promise<SeestarSession[]> {
  const { remote, rclone, env } = settings();
  try {
    const { stdout } = await run(rclone, [...RCLONE_FLAGS, "lsjson", "--recursive", "--files-only", "--no-mimetype", remote], {
      env,
      timeout: 60_000,
      maxBuffer: 64 * 1024 * 1024,
    });
    return findSessions(JSON.parse(stdout) as ListedFile[], Date.now());
  } catch (e) {
    console.warn("Seestar listing failed:", e instanceof Error ? e.message.slice(0, 500) : e);
    throw new SeestarError("Can't reach the Seestar. Check that it's switched on and connected to the home Wi-Fi.");
  }
}

export type SessionSummary = {
  key: string;
  target: string;
  date: string;
  files: number;
  bytes: number;
  /** Files not on the site yet. */
  newFiles: number;
  shootId: string | null;
};

const isImported = (have: { originalName: string; sizeBytes: bigint }[]) => {
  const keys = new Set(have.map((p) => `${p.originalName}|${p.sizeBytes}`));
  return (f: SessionFile) => keys.has(`${f.name}|${f.size}`);
};

const importedFiles = { where: { completedAt: { not: null } }, select: { originalName: true, sizeBytes: true } };

export async function summariseSessions(): Promise<SessionSummary[]> {
  const sessions = await listSessions();
  const shoots = await prisma.shoot.findMany({
    where: { seestarKey: { in: sessions.map((s) => s.key) } },
    select: { id: true, seestarKey: true, photos: importedFiles },
  });
  return sessions.map((s) => {
    const shoot = shoots.find((x) => x.seestarKey === s.key);
    const done = isImported(shoot?.photos ?? []);
    return {
      key: s.key,
      target: s.target,
      date: s.date,
      files: s.files.length,
      bytes: s.files.reduce((sum, f) => sum + f.size, 0),
      newFiles: s.files.filter((f) => !done(f)).length,
      shootId: shoot?.id ?? null,
    };
  });
}

export type ImportJob = {
  key: string;
  target: string;
  state: "running" | "done" | "failed";
  /** Files and bytes copied so far, of those that were missing when it began. */
  files: number;
  totalFiles: number;
  bytes: number;
  totalBytes: number;
  shootId: string | null;
  error?: string;
};

// One import at a time, tracked in memory: the app runs as a single process. If it restarts
// half-way, importing again carries on with the files that are missing.
const jobs = globalThis as unknown as { seestarJob?: ImportJob };

export const currentJob = (): ImportJob | null => jobs.seestarJob ?? null;

/** Starts an import and returns straight away. Follow it with currentJob. */
export function startImport(key: string, userId: string): ImportJob {
  if (jobs.seestarJob?.state === "running") throw new SeestarError("Another import is still running. Try again when it's finished.");
  const job: ImportJob = {
    key,
    target: key.split("|")[0],
    state: "running",
    files: 0,
    totalFiles: 0,
    bytes: 0,
    totalBytes: 0,
    shootId: null,
  };
  jobs.seestarJob = job;
  importSession(job, userId).then(
    () => {
      job.state = "done";
    },
    (e) => {
      console.error("Seestar import failed:", e);
      job.error = e instanceof SeestarError ? e.message : "Something went wrong. Import again to carry on.";
      job.state = "failed";
    },
  );
  return job;
}

async function importSession(job: ImportJob, userId: string) {
  // Listed afresh, so the browser only ever names a session and never a path.
  const session = (await listSessions()).find((s) => s.key === job.key);
  if (!session) throw new SeestarError("That session isn't on the telescope any more.");

  const existing = await prisma.shoot.findUnique({ where: { seestarKey: job.key }, select: { id: true, photos: importedFiles } });
  const done = isImported(existing?.photos ?? []);
  const missing = session.files.filter((f) => !done(f));
  job.totalFiles = missing.length;
  job.totalBytes = missing.reduce((sum, f) => sum + f.size, 0);
  job.shootId = existing?.id ?? null;
  if (missing.length === 0) return;

  const originals = path.dirname(originalPath("x"));
  await mkdir(originals, { recursive: true });
  const disk = await statfs(originals);
  if (disk.bavail * disk.bsize < job.totalBytes + KEEP_FREE_BYTES) throw new SeestarError("There isn't enough free space on the server.");

  const shootId = existing?.id ?? (await createShoot(session, userId));
  job.shootId = shootId;
  try {
    for (const file of missing) {
      await importFile(file, shootId, userId);
      job.files++;
      job.bytes += file.size;
    }
  } catch (e) {
    // Don't leave an empty shoot behind if nothing arrived.
    const { count } = await prisma.shoot.deleteMany({ where: { id: shootId, seestarKey: job.key, photos: { none: {} } } });
    if (count > 0) job.shootId = null;
    throw e;
  }
}

async function createShoot(session: SeestarSession, userId: string): Promise<string> {
  // "M 8" becomes "M 8 Lagoon Nebula" if the site already knows its common name.
  const parsed = parseObject(session.target);
  const known = parsed && (await prisma.skyObject.findUnique({ where: { key: parsed.key }, select: { key: true, name: true } }));
  const shoot = await prisma.shoot.create({
    data: {
      title: (known ? fullName(known) : session.target).slice(0, 120),
      takenOn: new Date(`${session.date}T00:00:00Z`),
      equipment: "Seestar",
      seestarKey: session.key,
      createdById: userId,
    },
    select: { id: true },
  });
  return shoot.id;
}

async function importFile(file: SessionFile, shootId: string, userId: string) {
  const { id } = await prisma.photo.create({
    data: {
      shootId,
      kind: file.kind,
      originalName: file.name,
      sizeBytes: file.size,
      takenOn: parseDate(file.name),
      uploadedById: userId,
    },
    select: { id: true },
  });
  try {
    await download(file, originalPath(id));
    const preview = file.kind === "FINISHED" ? await makePreviews(id) : null;
    await prisma.photo.update({
      where: { id },
      data: { receivedBytes: file.size, completedAt: new Date(), previewWidth: preview?.width, previewHeight: preview?.height },
    });
  } catch (e) {
    await prisma.photo.deleteMany({ where: { id } });
    await deleteFiles(id);
    throw e;
  }
}

async function download(file: SessionFile, destination: string) {
  const { remote, rclone, env } = settings();
  const child = spawn(rclone, [...RCLONE_FLAGS, "cat", `${remote}/${file.path}`], { env, stdio: ["ignore", "pipe", "pipe"] });
  let stderr = "";
  child.stderr.on("data", (d: Buffer) => {
    if (stderr.length < 2000) stderr += d.toString();
  });
  const exit = new Promise<number | null>((resolve, reject) => {
    child.once("error", reject);
    child.once("close", resolve);
  });
  const out = createWriteStream(destination, { flags: "wx" });
  try {
    const [, code] = await Promise.all([pipeline(child.stdout, out), exit]);
    if (code !== 0) throw new Error(`rclone exited with ${code}`);
  } catch (e) {
    child.kill();
    console.warn(`Seestar download of ${file.name} failed:`, e instanceof Error ? e.message : e, stderr.trim());
    throw new SeestarError("The connection to the Seestar was lost. Import again to carry on from here.");
  }
  if (out.bytesWritten !== file.size) throw new SeestarError("The telescope is still saving files. Try again in a minute.");
}
