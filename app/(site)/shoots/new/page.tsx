import type { Metadata } from "next";
import ShootForm from "@/components/ShootForm";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: "New shoot" };

export default async function NewShootPage() {
  await requireSession();
  return (
    <>
      <h1 className="text-4xl">New shoot</h1>
      <ShootForm />
    </>
  );
}
