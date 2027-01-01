// Adds a user or changes their password: npm run user:set -- "Name"
// Asks for the password, or reads it from standard input when piped. Never pass it as an argument.
import "dotenv/config";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { hashPassword } from "../lib/password";
import { prisma } from "../lib/prisma";

async function readPassword(): Promise<string> {
  if (process.stdin.isTTY) process.stdout.write("Password (not shown): ");
  const silent = new Writable({ write: (_chunk, _enc, done) => done() });
  const rl = createInterface({ input: process.stdin, output: silent, terminal: process.stdin.isTTY });
  const password = await rl.question("");
  rl.close();
  if (process.stdin.isTTY) process.stdout.write("\n");
  return password;
}

async function main() {
  const name = process.argv[2]?.trim();
  if (!name) throw new Error('Usage: npm run user:set -- "Name"');
  const password = await readPassword();
  if (password.length < 6) throw new Error("The password must be at least 6 characters.");
  const passwordHash = await hashPassword(password);
  await prisma.user.upsert({
    where: { login: name.toLowerCase() },
    update: { passwordHash, sessionVersion: { increment: 1 } },
    create: { name, login: name.toLowerCase(), passwordHash },
  });
  console.log(`Saved ${name}.`);
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
