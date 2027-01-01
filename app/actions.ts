"use server";

import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { hashPassword, verifyPassword } from "@/lib/password";
import { findOrCreateObject } from "@/lib/findObject";
import { prisma } from "@/lib/prisma";
import { allowAttempt, clearFailures, recordFailure } from "@/lib/rateLimit";
import { requireSession, setSessionCookie } from "@/lib/session";
import { SESSION_COOKIE } from "@/lib/sessionToken";
import { parseObject } from "@/lib/skyObjects";
import { deleteFiles } from "@/lib/storage";

export type FormState = { error: string } | undefined;

const Login = z.object({ name: z.string().trim().min(1).max(100), password: z.string().min(1).max(200) });

// Checked when the name is unknown, so the answer takes as long as for a real one.
const decoyHash = hashPassword("no such user");

export async function login(_prev: FormState, form: FormData): Promise<FormState> {
  const parsed = Login.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "Enter your name and password." };
  const loginName = parsed.data.name.toLowerCase();

  // nginx sets X-Real-IP. Limiting per address and name stops one address locking everyone out.
  const address = (await headers()).get("x-real-ip") ?? "local";
  const keys = [`ip:${address}`, `ip+name:${address}:${loginName}`];
  const now = Date.now();
  if (!keys.every((k) => allowAttempt(k, now))) return { error: "Too many attempts. Try again in 15 minutes." };

  const user = await prisma.user.findUnique({
    where: { login: loginName },
    select: { id: true, passwordHash: true, sessionVersion: true },
  });
  const ok = await verifyPassword(parsed.data.password, user?.passwordHash ?? (await decoyHash));
  if (!user || !ok) {
    keys.forEach((k) => recordFailure(k, now));
    return { error: "That name and password don't match." };
  }
  keys.forEach(clearFailures);
  await setSessionCookie(user.id, user.sessionVersion);
  redirect("/");
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}

/** Opens an object's shoots, adding the object if it's new. */
export async function openObject(_prev: FormState, form: FormData): Promise<FormState> {
  await requireSession();
  const text = z.string().trim().min(1).max(120).safeParse(form.get("object"));
  const object = text.success ? parseObject(text.data) : null;
  if (!object) return { error: "Enter a number and name, e.g. M 42 Orion Nebula." };
  redirect(`/shoots/${await findOrCreateObject(object)}`);
}

/** Deletes a photo you uploaded, finished or still uploading. */
export async function deletePhoto(id: string): Promise<FormState> {
  const session = await requireSession();
  const photo = await prisma.photo.findFirst({
    where: { id: String(id), uploadedById: session.userId },
    select: { id: true },
  });
  if (!photo) return { error: "Only the person who uploaded this can delete it." };
  await prisma.photo.delete({ where: { id: photo.id } });
  await deleteFiles(photo.id);
  revalidatePath("/", "layout");
}
