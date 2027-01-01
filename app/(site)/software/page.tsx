import type { Metadata } from "next";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: "Software" };

const VIDEO = {
  title: "Stacking Wizard + Astro Wizard: The easiest astrophotography workflow?",
  src: "https://www.youtube-nocookie.com/embed/ZCbNKiOtJPc?start=84",
};

const SOFTWARE = [
  { name: "AstroWizard", url: "https://astrowizard.lukomatico.com/", about: "Turns a stacked image into a finished photo in guided steps." },
  {
    name: "StackingWizard",
    url: "https://astrowizard.lukomatico.com/stackingwizard.html",
    about: "Sorts, aligns and stacks a night of raw files, ready for AstroWizard.",
  },
  { name: "GraXpert", url: "https://graxpert.com/", about: "Removes background gradients and reduces noise." },
  { name: "StarNet2", url: "https://starnetastro.com/", about: "Removes the stars from an image so the nebula can be processed separately." },
];

export default async function SoftwarePage() {
  await requireSession();
  return (
    <>
      <h1 className="text-4xl">Software</h1>
      <div className="mt-8 aspect-video max-w-4xl overflow-hidden rounded-sm bg-panel">
        <iframe
          src={VIDEO.src}
          title={VIDEO.title}
          // YouTube refuses to play without a referrer, which the site's own policy would hide.
          referrerPolicy="strict-origin-when-cross-origin"
          allow="encrypted-media; picture-in-picture; fullscreen; web-share"
          allowFullScreen
          className="size-full border-0"
        />
      </div>
      <section aria-labelledby="downloads" className="mt-12 max-w-4xl">
        <h2 id="downloads" className="mb-4 text-2xl">
          Downloads
        </h2>
        <ul className="divide-y divide-line border-y border-line">
          {SOFTWARE.map((s) => (
            <li key={s.name} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4">
              <div className="min-w-0 flex-1 basis-64">
                <h3 className="text-xl">{s.name}</h3>
                <p className="text-dim">{s.about}</p>
              </div>
              <a href={s.url} target="_blank" rel="noreferrer" className="btn" aria-label={`Download ${s.name} (opens its website in a new tab)`}>
                Download
              </a>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
