import Link from "next/link";
import { logout } from "@/app/actions";
import MainNav from "@/components/MainNav";
import { requireSession } from "@/lib/session";

export default async function SiteLayout({ children }: LayoutProps<"/">) {
  const session = await requireSession();
  return (
    <>
      <a href="#main" className="btn sr-only bg-night focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-10">
        Skip to content
      </a>
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:gap-x-6 sm:px-6">
          <Link href="/" className="font-display text-xl font-semibold min-[360px]:text-2xl tracking-tight [font-stretch:118%] hover:text-torch-bright active:text-torch">
            AstroPhoto&rsquo;s
          </Link>
          <MainNav />
          <form action={logout} className="ml-auto flex items-center gap-3 sm:gap-4">
            <span className="text-dim">{session.name}</span>
            <button type="submit" className="link min-h-11">
              Sign out
            </button>
          </form>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        {children}
      </main>
    </>
  );
}
