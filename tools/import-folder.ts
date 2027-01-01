// Imports a folder of images straight into storage, for loads too big for the browser:
//   npm run import -- "User name" /path/to/folder [--move]
//
// The folder is laid out like this:
//   Final Images/M8_Lagoon-Nebula_18092026.jpg        gallery images, grouped by file name
//   M8 - Lagoon Nebula/<any folders>/Light_....fit    raw files, grouped by the top folder
//
// Safe to re-run: files already imported (same object, name and size) are skipped.
// --move moves files instead of copying them. Use it only on a temporary copy.
import "dotenv/config";
import { constants } from "node:fs";
import { copyFile, mkdir, readdir, rename, stat } from "node:fs/promises";
import path from "node:path";
import { type Kind, uploadProblem } from "../lib/files";
import { findOrCreateObject } from "../lib/findObject";
import { prisma } from "../lib/prisma";
import { parseDate, parseObject } from "../lib/skyObjects";
import { deleteFiles, makePreviews, originalPath } from "../lib/storage";

const FINAL_IMAGES = "final images";

async function main() {
  const args = process.argv.slice(2).filter((a) => a !== "--move");
  const move = process.argv.includes("--move");
  if (args.length !== 2) throw new Error('Usage: npm run import -- "User name" /path/to/folder [--move]');
  const [userName, root] = args;
  const user = await prisma.user.findUnique({ where: { login: userName.toLowerCase() }, select: { id: true } });
  if (!user) throw new Error(`No user called ${userName}.`);

  const entries = await readdir(root, { recursive: true, withFileTypes: true });
  const files = entries.filter((e) => e.isFile()).map((e) => path.join(e.parentPath, e.name));
  files.sort();
  let added = 0;
  let present = 0;
  let skipped = 0;
  for (const file of files) {
    const relative = path.relative(root, file);
    const top = relative.split(path.sep)[0];
    const name = path.basename(file);
    const kind: Kind = top.toLowerCase() === FINAL_IMAGES ? "FINISHED" : "RAW";
    const size = (await stat(file)).size;
    const object = relative === name ? null : parseObject(kind === "FINISHED" ? name : top);
    const problem = object ? uploadProblem(kind, name, size) : "can't tell which object it is.";
    if (!object || problem) {
      console.warn(`Skipped ${relative}: ${problem}`);
      skipped++;
      continue;
    }

    const objectId = await findOrCreateObject(object);
    const existing = await prisma.photo.findFirst({
      where: { objectId, kind, originalName: name, sizeBytes: size, completedAt: { not: null } },
      select: { id: true },
    });
    if (existing) {
      present++;
      continue;
    }
    const { id } = await prisma.photo.create({
      data: { objectId, kind, originalName: name, sizeBytes: size, takenOn: parseDate(name), uploadedById: user.id },
      select: { id: true },
    });
    try {
      await mkdir(path.dirname(originalPath(id)), { recursive: true });
      if (move) await rename(file, originalPath(id));
      else await copyFile(file, originalPath(id), constants.COPYFILE_EXCL);
    } catch (e) {
      await prisma.photo.delete({ where: { id } });
      if (!move) await deleteFiles(id);
      throw e;
    }
    const preview = kind === "FINISHED" ? await makePreviews(id) : null;
    await prisma.photo.update({
      where: { id },
      data: { receivedBytes: size, completedAt: new Date(), previewWidth: preview?.width, previewHeight: preview?.height },
    });
    added++;
  }
  console.log(`${added} added, ${present} already there, ${skipped} skipped.`);
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
