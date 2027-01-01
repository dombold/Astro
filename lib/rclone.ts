// Runs rclone, which reads the telescope's shared folder and writes to the NAS.
import "server-only";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);

export const RCLONE_FLAGS = ["--config", "/dev/null", "--contimeout", "8s", "--timeout", "60s", "--low-level-retries", "3", "--retries", "1"];

/** rclone gets only what's listed here, so none of the app's own secrets. */
export const rcloneEnv = (extra: Record<string, string> = {}) =>
  ({ PATH: "/usr/bin:/bin", HOME: "/nonexistent", ...extra }) as unknown as NodeJS.ProcessEnv;

/** One line of `rclone lsjson`. */
export type ListedFile = { Path: string; Name: string; Size: number; ModTime: string };

export async function listRemote(rclone: string, remote: string, env: NodeJS.ProcessEnv, options: string[]): Promise<ListedFile[]> {
  const { stdout } = await run(rclone, [...RCLONE_FLAGS, "lsjson", "--no-mimetype", ...options, remote], {
    env,
    timeout: 120_000,
    maxBuffer: 64 * 1024 * 1024,
  });
  return JSON.parse(stdout) as ListedFile[];
}

/** Copies one file. rclone checks that it arrived whole. */
export async function copyFileTo(rclone: string, source: string, destination: string, env: NodeJS.ProcessEnv) {
  await run(rclone, [...RCLONE_FLAGS, "copyto", source, destination], { env });
}
