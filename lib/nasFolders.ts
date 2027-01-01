// Decides where a shoot's files go on the NAS. Pure.
//   M8 - Lagoon Nebula/2026-09-08/Light_....fit
import { type SkyObjectName, designation, parseObject } from "./skyObjects";

const safe = (text: string) => text.replace(/[\\/:*?"<>|]/g, "-").replace(/[. ]+$/, "");

/** An existing folder for the object, whatever its exact spelling, or the name for a new one. */
export function folderFor(object: SkyObjectName, existing: string[]): string {
  const match = existing.find((f) => parseObject(f)?.key === object.key);
  if (match) return match;
  const number = designation(object.key)?.replace(/\bM (?=\d)/g, "M");
  return safe([number, object.name].filter(Boolean).join(" - ")) || "Unnamed";
}

type Stored = { Path: string; Name: string; Size: number };

/** The files the folder doesn't have yet, each with the path to copy it to. Never the path of an existing file. */
export function missingFiles<T extends { originalName: string; sizeBytes: bigint; takenOn: Date | null }>(files: T[], stored: Stored[]) {
  const have = new Set(stored.flatMap((f) => [`${f.Name}|${f.Size}`, `${f.Name.replace(/ \(\d+\)(?=\.[^.]*$|$)/, "")}|${f.Size}`]));
  const taken = new Set(stored.map((f) => f.Path.toLowerCase()));
  const missing: { file: T; path: string }[] = [];
  for (const file of files) {
    const name = safe(file.originalName);
    const key = `${name}|${file.sizeBytes}`;
    if (have.has(key)) continue;
    have.add(key);
    const folder = file.takenOn?.toISOString().slice(0, 10) ?? "undated";
    const dot = name.lastIndexOf(".");
    const [stem, ext] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ""];
    let path = `${folder}/${name}`;
    for (let n = 2; taken.has(path.toLowerCase()); n++) path = `${folder}/${stem} (${n})${ext}`;
    taken.add(path.toLowerCase());
    missing.push({ file, path });
  }
  return missing;
}
