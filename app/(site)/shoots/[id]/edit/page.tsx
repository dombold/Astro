import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ShootForm from "@/components/ShootForm";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: "Edit shoot" };

export default async function EditShootPage({ params }: PageProps<"/shoots/[id]/edit">) {
  const session = await requireSession();
  const { id } = await params;
  const shoot = await prisma.shoot.findFirst({ where: { id, createdById: session.userId } });
  if (!shoot) notFound();
  return (
    <>
      <h1 className="text-4xl">Edit shoot</h1>
      <ShootForm
        shoot={{
          id: shoot.id,
          title: shoot.title,
          takenOn: shoot.takenOn?.toISOString().slice(0, 10) ?? "",
          equipment: shoot.equipment ?? "",
          notes: shoot.notes ?? "",
        }}
      />
    </>
  );
}
