import "server-only";
import { downloadZip } from "client-zip";
import { attachment, fileStream } from "@/lib/download";
import { uniqueNames } from "@/lib/files";
import { originalPath } from "@/lib/storage";

type ZipFile = { id: string; originalName: string; sizeBytes: bigint; createdAt: Date };

/** The files as one zip, streamed as it's made (stored, not compressed). */
export function zipResponse(title: string, files: ZipFile[]): Response {
  const names = uniqueNames(files.map((f) => f.originalName));
  // A generator, so each file is only opened when the zip reaches it.
  async function* entries() {
    for (const [i, f] of files.entries()) {
      yield { name: names[i], lastModified: f.createdAt, size: Number(f.sizeBytes), input: fileStream(originalPath(f.id)) };
    }
  }
  const metadata = files.map((f, i) => ({ name: names[i], size: Number(f.sizeBytes) }));
  const zip = downloadZip(entries(), { metadata });
  const headers = new Headers(zip.headers);
  headers.set("Content-Disposition", attachment(`${title.replace(/[\\/:*?"<>|]/g, "-")}.zip`));
  headers.set("Cache-Control", "private, no-store");
  return new Response(zip.body, { headers });
}
