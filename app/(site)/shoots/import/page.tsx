import type { Metadata } from "next";
import { notFound } from "next/navigation";
import SeestarImport from "@/components/SeestarImport";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: "Import from Seestar" };

export default async function ImportPage() {
  await requireSession();
  if (!process.env.SEESTAR_REMOTE) notFound();
  return (
    <>
      <h1 className="text-4xl">Import from Seestar</h1>
      <p className="mt-3 max-w-prose text-dim">
        Copies a session&rsquo;s photos and FITS files from the telescope into a new shoot. Nothing on the telescope is changed or deleted.
      </p>
      <SeestarImport />
    </>
  );
}
