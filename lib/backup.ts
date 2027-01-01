// Copies shoots from the server to the NAS. Only ever adds files there: nothing is replaced or deleted.
import "server-only";
import { type Job, UserError, startJob } from "@/lib/jobs";
import { folderFor, missingFiles } from "@/lib/nasFolders";
import { prisma } from "@/lib/prisma";
import { copyFileTo, listRemote, rcloneEnv } from "@/lib/rclone";
import { fullName } from "@/lib/skyObjects";
import { originalPath } from "@/lib/storage";

function settings() {
  const remote = process.env.NAS_REMOTE;
  const rclone = process.env.RCLONE_PATH;
  if (!remote || !rclone) throw new UserError("The NAS isn't connected yet. Run deploy/setup-nas.sh on the server first.");
  // NAS_PASSWORD is in the scrambled form that rclone expects (see deploy/setup-nas.sh).
  return { remote, rclone, env: rcloneEnv({ RCLONE_SMB_USER: process.env.NAS_USER ?? "", RCLONE_SMB_PASS: process.env.NAS_PASSWORD ?? "" }) };
}

/** Backs up one object's shoots, or every shoot. Returns straight away. */
export async function startBackup(objectId: string | null): Promise<Job> {
  settings();
  const object = objectId ? await prisma.skyObject.findUnique({ where: { id: objectId }, select: { key: true, name: true } }) : null;
  if (objectId && !object) throw new UserError("That shoot isn't on the site any more.");
  return startJob("backup", object ? fullName(object) : "All shoots", objectId, backUp);
}

async function backUp(job: Job) {
  const { remote, rclone, env } = settings();
  const objects = await prisma.skyObject.findMany({
    where: { id: job.objectId ?? undefined, photos: { some: { kind: "RAW", completedAt: { not: null } } } },
    select: {
      key: true,
      name: true,
      photos: {
        where: { kind: "RAW", completedAt: { not: null } },
        orderBy: [{ takenOn: "asc" }, { originalName: "asc" }],
        select: { id: true, originalName: true, sizeBytes: true, takenOn: true },
      },
    },
  });

  const copies: { id: string; bytes: number; destination: string }[] = [];
  try {
    const folders = (await listRemote(rclone, remote, env, ["--dirs-only"])).map((d) => d.Name);
    for (const object of objects) {
      const folder = folderFor(object, folders);
      const stored = folders.includes(folder) ? await listRemote(rclone, `${remote}/${folder}`, env, ["--recursive", "--files-only"]) : [];
      for (const { file, path } of missingFiles(object.photos, stored)) {
        copies.push({ id: file.id, bytes: Number(file.sizeBytes), destination: `${remote}/${folder}/${path}` });
      }
    }
  } catch (e) {
    console.warn("NAS listing failed:", e instanceof Error ? e.message.slice(0, 500) : e);
    throw new UserError("Can't reach the NAS. Check that it's switched on and that its password hasn't changed.");
  }

  job.totalFiles = copies.length;
  job.totalBytes = copies.reduce((sum, c) => sum + c.bytes, 0);
  for (const { id, bytes, destination } of copies) {
    try {
      await copyFileTo(rclone, originalPath(id), destination, env);
    } catch (e) {
      console.warn("NAS copy failed:", e instanceof Error ? e.message.slice(0, 500) : e);
      throw new UserError("Copying to the NAS stopped. Check that it's switched on and has free space, then back up again to carry on.");
    }
    job.files++;
    job.bytes += bytes;
  }
}
