import type { Metadata, Viewport } from "next";
import { Archivo, Source_Sans_3 } from "next/font/google";
import "./globals.css";

const heading = Archivo({ variable: "--font-heading", subsets: ["latin"], axes: ["wdth"] });
const body = Source_Sans_3({ variable: "--font-body", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "AstroPhoto’s", template: "%s · AstroPhoto’s" },
  description: "Private astrophotography sharing.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#0e0f11", colorScheme: "dark" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${heading.variable} ${body.variable} antialiased`}>
      <body className="flex min-h-dvh flex-col font-sans text-[1.0625rem] leading-relaxed">{children}</body>
    </html>
  );
}
