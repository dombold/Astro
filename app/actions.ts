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
import { removeStalledUploads } from "@/lib/stalledUploads";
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

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((s) => s || null);

const ShootFields = z.object({
  title: z.string().trim().min(1, "Give the shoot a name.").max(120),
  takenOn: z
    .union([z.literal(""), z.iso.date()])
    .transform((s) => (s ? new Date(`${s}T00:00:00Z`) : null)),
  equipment: optionalText(500),
  notes: optionalText(5000),
});

/** Creates a shoot, or updates one you created when `id` is given. */
export async function saveShoot(id: string | null, _prev: FormState, form: FormData): Promise<FormState> {
  const session = await requireSession();
  const parsed = ShootFields.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  let shootId = id;
  if (shootId === null) {
    const shoot = await prisma.shoot.create({ data: { ...parsed.data, createdById: session.userId }, select: { id: true } });
    shootId = shoot.id;
  } else {
    const { count } = await prisma.shoot.updateMany({
      where: { id: String(shootId), createdById: session.userId },
      data: parsed.data,
    });
    if (count === 0) return { error: "Only the person who created this shoot can change it." };
  }
  revalidatePath("/", "layout");
  redirect(`/shoots/${shootId}`);
}

/** Only an empty shoot can be deleted, so nobody's photos go with it by accident. */
export async function deleteShoot(id: string): Promise<FormState> {
  const session = await requireSession();
  // Unfinished uploads aren't shown, so don't let an old one block this. A live one still does.
  await removeStalledUploads({ shootId: String(id) }, 10 * 60 * 1000);
  const { count } = await prisma.shoot.deleteMany({
    where: { id: String(id), createdById: session.userId, photos: { none: {} } },
  });
  if (count === 0) return { error: "Only an empty shoot can be deleted, by the person who created it." };
  revalidatePath("/", "layout");
  redirect("/shoots");
}

/** Opens an object's raw files page, adding the object if it's new. */
export async function openObject(_prev: FormState, form: FormData): Promise<FormState> {
  await requireSession();
  const text = z.string().trim().min(1).max(120).safeParse(form.get("object"));
  const object = text.success ? parseObject(text.data) : null;
  if (!object) return { error: "Enter a number and name, e.g. M 42 Orion Nebula." };
  redirect(`/raw/${await findOrCreateObject(object)}`);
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
