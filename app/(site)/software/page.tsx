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
  {
    name: "Stargazing Hub",
    url: "https://stargazinghub.com/",
    about: "Phone app with a sky map, light pollution map and hourly astronomy weather.",
  },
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
      <section aria-labelledby="programs" className="mt-12 max-w-4xl">
        <h2 id="programs" className="mb-4 text-2xl">
          Programs
        </h2>
        <ul className="divide-y divide-line border-y border-line">
          {SOFTWARE.map((s) => (
            <li key={s.name} className="py-4">
              <h3 className="text-xl">
                <a href={s.url} target="_blank" rel="noreferrer" className="link inline-flex min-h-11 items-center">
                  {s.name}
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </h3>
              <p className="text-dim">{s.about}</p>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
