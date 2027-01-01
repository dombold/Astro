import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6">
      <h1 className="text-4xl">Page not found</h1>
      <p className="mt-3 text-dim">It may have been deleted.</p>
      <Link href="/" className="btn mt-6">
        Back to the gallery
      </Link>
    </main>
  );
}
