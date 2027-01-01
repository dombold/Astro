// Uploaded files on disk. Names come only from database ids, never from the uploader.
import "server-only";
import { mkdir, open, rm } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

export type PreviewSize = "thumb" | "large";

const PREVIEW_PIXELS: Record<PreviewSize, number> = { thumb: 800, large: 2560 };

function root(): string {
  const dir = process.env.STORAGE_DIR;
  if (!dir || !path.isAbsolute(dir)) throw new Error("STORAGE_DIR must be set to an absolute path");
  return dir;
}

function inStorage(folder: "originals" | "previews", id: string, suffix = ""): string {
  if (!/^[a-z0-9]+$/.test(id)) throw new Error("Invalid photo id");
  return path.join(/* turbopackIgnore: true */ root(), folder, id + suffix);
}

export const originalPath = (id: string) => inStorage("originals", id);
export const previewPath = (id: string, size: PreviewSize) => inStorage("previews", id, `-${size}.webp`);

export async function createOriginal(id: string) {
  const file = originalPath(id);
  await mkdir(path.dirname(file), { recursive: true });
  await (await open(file, "wx")).close();
}

export async function writeChunk(id: string, offset: number, chunk: Uint8Array) {
  const handle = await open(originalPath(id), "r+");
  try {
    let written = 0;
    while (written < chunk.length) {
      written += (await handle.write(chunk, written, chunk.length - written, offset + written)).bytesWritten;
    }
  } finally {
    await handle.close();
  }
}

/**
 * Makes the browser-friendly previews. Returns the large one's size, or null if the picture
 * can't be read. Previews carry no metadata, so no GPS position from the original.
 */
export async function makePreviews(id: string): Promise<{ width: number; height: number } | null> {
  await mkdir(path.dirname(previewPath(id, "large")), { recursive: true });
  try {
    const render = (input: string, size: PreviewSize) =>
      sharp(input, { limitInputPixels: 600_000_000 })
        .rotate()
        .resize(PREVIEW_PIXELS[size], PREVIEW_PIXELS[size], { fit: "inside", withoutEnlargement: true })
        .toColourspace("srgb")
        .webp({ quality: size === "large" ? 90 : 82 })
        .toFile(previewPath(id, size));
    const large = await render(originalPath(id), "large");
    await render(previewPath(id, "large"), "thumb");
    return { width: large.width, height: large.height };
  } catch (e) {
    console.warn(`No preview for photo ${id}:`, e instanceof Error ? e.message : e);
    return null;
  }
}

export async function deleteFiles(id: string) {
  await Promise.all([originalPath(id), previewPath(id, "thumb"), previewPath(id, "large")].map((f) => rm(f, { force: true })));
}
