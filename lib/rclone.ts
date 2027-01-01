// Runs rclone, which reads the telescope's shared folder.
import "server-only";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);

export const RCLONE_FLAGS = ["--config", "/dev/null", "--contimeout", "8s", "--timeout", "60s", "--low-level-retries", "3", "--retries", "1"];

/** rclone gets only this, so none of the app's own secrets. */
export const RCLONE_ENV = { PATH: "/usr/bin:/bin", HOME: "/nonexistent" } as unknown as NodeJS.ProcessEnv;

/** One line of `rclone lsjson`. */
export type ListedFile = { Path: string; Name: string; Size: number; ModTime: string };

export async function listRemote(rclone: string, remote: string, options: string[]): Promise<ListedFile[]> {
  const { stdout } = await run(rclone, [...RCLONE_FLAGS, "lsjson", "--no-mimetype", ...options, remote], {
    env: RCLONE_ENV,
    timeout: 120_000,
    maxBuffer: 64 * 1024 * 1024,
  });
  return JSON.parse(stdout) as ListedFile[];
}
