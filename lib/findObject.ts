import { prisma } from "./prisma";
import type { SkyObjectName } from "./skyObjects";

/** The object's id, adding it if it's new. Fills in the common name if it was missing. */
export async function findOrCreateObject({ key, name }: SkyObjectName): Promise<string> {
  const object = await prisma.skyObject.upsert({
    where: { key },
    update: {},
    create: { key, name },
    select: { id: true, name: true },
  });
  if (!object.name && name) await prisma.skyObject.update({ where: { id: object.id }, data: { name } });
  return object.id;
}
