import type { Metadata } from "next";
import { redirect } from "next/navigation";
import LoginForm from "@/components/LoginForm";
import StarTrails from "@/components/StarTrails";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage() {
  if (await getSession()) redirect("/");
  return (
    <div className="grid flex-1 grid-rows-[38dvh_1fr] md:grid-cols-[1.4fr_1fr] md:grid-rows-1">
      <div className="relative overflow-hidden bg-black">
        <StarTrails className="absolute inset-0 size-full" />
      </div>
      <main className="flex items-start px-6 py-10 md:items-center md:px-14">
        <div className="w-full max-w-sm">
          <h1 className="text-4xl sm:text-5xl md:text-4xl lg:text-5xl">AstroPhoto&rsquo;s</h1>
          <LoginForm />
        </div>
      </main>
    </div>
  );
}
