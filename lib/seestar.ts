// Reads a Seestar telescope's shared folder with rclone, and imports sessions into Shoots.
// Only ever lists and reads: nothing on the telescope is changed.
import "server-only";
import { spawn } from "node:child_process";
import { createWriteStream } from "node:fs";
import { mkdir, statfs } from "node:fs/promises";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { findOrCreateObject } from "@/lib/findObject";
import { type Job, UserError, startJob } from "@/lib/jobs";
import { prisma } from "@/lib/prisma";
import { RCLONE_FLAGS, listRemote, rcloneEnv } from "@/lib/rclone";
import { type SeestarSession, type SessionFile, findSessions, isPicture } from "@/lib/seestarSessions";
import { type SkyObjectName, fullName, parseDate, parseObject } from "@/lib/skyObjects";
import { deleteFiles, makePreviews, originalPath } from "@/lib/storage";

const KEEP_FREE_BYTES = 20 * 1024 ** 3;

function settings() {
  const remote = process.env.SEESTAR_REMOTE;
  const rclone = process.env.RCLONE_PATH;
  if (!remote || !rclone) throw new UserError("Importing from a Seestar isn't set up on this site.");
  return { remote, rclone, env: rcloneEnv() };
}

async function listSessions(): Promise<SeestarSession[]> {
  const { remote, rclone, env } = settings();
  try {
    return findSessions(await listRemote(rclone, remote, env, ["--recursive", "--files-only"]), Date.now());
  } catch (e) {
    console.warn("Seestar listing failed:", e instanceof Error ? e.message.slice(0, 500) : e);
    throw new UserError("Can't reach the Seestar. Check that it's switched on and connected to the home Wi-Fi.");
  }
}

/**
 * The object a target belongs to. The telescope's name for it can differ from ours (it calls M 8
 * "NGC 6530"), so files already on the site with the same label come first.
 */
async function objectFor(target: string): Promise<SkyObjectName> {
  if (!/^unknown$/i.test(target)) {
    const [match] = await prisma.$queryRaw<SkyObjectName[]>`
      SELECT o."key", o."name" FROM "Photo" p JOIN "SkyObject" o ON o."id" = p."objectId"
      WHERE p."kind" = 'RAW' AND p."completedAt" IS NOT NULL AND strpos(p."originalName", ${`_${target}_`}) > 0
      ORDER BY p."createdAt" DESC LIMIT 1`;
    if (match) return match;
  }
  const parsed = parseObject(target) ?? { key: target.toUpperCase(), name: target };
  const known = await prisma.skyObject.findUnique({ where: { key: parsed.key }, select: { key: true, name: true } });
  return known ?? parsed;
}

/** Tells which files are on the site already, by name and size. */
async function importedFiles(files: SessionFile[]) {
  const photos = await prisma.photo.findMany({
    where: { objectId: { not: null }, completedAt: { not: null }, originalName: { in: files.map((f) => f.name) } },
    select: { originalName: true, sizeBytes: true, objectId: true },
  });
  const byKey = new Map(photos.map((p) => [`${p.originalName}|${p.sizeBytes}`, p.objectId]));
  return (f: SessionFile) => byKey.get(`${f.name}|${f.size}`) ?? null;
}

export type SessionSummary = {
  key: string;
  /** The telescope's name for it. */
  target: string;
  /** Where it goes on the site, e.g. "M 8 Lagoon Nebula". */
  object: string;
  date: string;
  files: number;
  bytes: number;
  /** Files not on the site yet. */
  newFiles: number;
  /** Set once any of it is on the site. */
  objectId: string | null;
};

export async function summariseSessions(): Promise<SessionSummary[]> {
  const sessions = await listSessions();
  const imported = await importedFiles(sessions.flatMap((s) => s.files));
  return Promise.all(
    sessions.map(async (s) => ({
      key: s.key,
      target: s.target,
      object: fullName(await objectFor(s.target)),
      date: s.date,
      files: s.files.length,
      bytes: s.files.reduce((sum, f) => sum + f.size, 0),
      newFiles: s.files.filter((f) => !imported(f)).length,
      objectId: s.files.map(imported).find((id) => id !== null) ?? null,
    })),
  );
}

/** Starts an import and returns straight away. */
export const startImport = (key: string, userId: string): Job =>
  startJob("import", key.split("|")[0], null, (job) => importSession(job, key, userId));

async function importSession(job: Job, key: string, userId: string) {
  // Listed afresh, so the browser only ever names a session and never a path.
  const session = (await listSessions()).find((s) => s.key === key);
  if (!session) throw new UserError("That session isn't on the telescope any more.");

  const imported = await importedFiles(session.files);
  const missing = session.files.filter((f) => !imported(f));
  const object = await objectFor(session.target);
  job.label = fullName(object);
  job.totalFiles = missing.length;
  job.totalBytes = missing.reduce((sum, f) => sum + f.size, 0);
  if (missing.length === 0) return;

  const originals = path.dirname(originalPath("x"));
  await mkdir(originals, { recursive: true });
  const disk = await statfs(originals);
  if (disk.bavail * disk.bsize < job.totalBytes + KEEP_FREE_BYTES) throw new UserError("There isn't enough free space on the server.");

  const objectId = await findOrCreateObject(object);
  for (const file of missing) {
    await importFile(file, { objectId, takenOn: parseDate(file.name) ?? new Date(`${session.date}T00:00:00Z`), uploadedById: userId });
    job.objectId = objectId;
    job.files++;
    job.bytes += file.size;
  }
}

async function importFile(file: SessionFile, details: { objectId: string; takenOn: Date; uploadedById: string }) {
  // JPGs too: FINISHED would put the telescope's own pictures in the gallery, among the processed ones.
  const { id } = await prisma.photo.create({
    data: { ...details, kind: "RAW", originalName: file.name, sizeBytes: file.size },
    select: { id: true },
  });
  try {
    await download(file, originalPath(id));
    const preview = isPicture(file.name) ? await makePreviews(id) : null;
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
    throw new UserError("The connection to the Seestar was lost. Import again to carry on from here.");
  }
  if (out.bytesWritten !== file.size) throw new UserError("The telescope is still saving files. Try again in a minute.");
}
