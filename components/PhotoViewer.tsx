"use client";

import { useRef, useState } from "react";

type Props = { id: string; name: string; width: number; height: number };

/** A finished shot in the grid; opens large over the page. */
export default function PhotoViewer({ id, name, width, height }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [opened, setOpened] = useState(false); // load the large preview only when it's wanted
  return (
    <>
      <button
        type="button"
        aria-label={`View ${name} large`}
        className="block w-full overflow-hidden rounded-sm bg-panel hover:opacity-90 active:opacity-80"
        onClick={() => {
          setOpened(true);
          dialog.current?.showModal();
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- private, already resized */}
        <img src={`/api/photos/${id}/preview?size=thumb`} alt={name} width={width} height={height} loading="lazy" className="h-auto w-full" />
      </button>
      <dialog
        ref={dialog}
        aria-label={name}
        className="m-0 h-dvh max-h-none w-screen max-w-none bg-black text-bone"
        onClick={(e) => {
          if (!(e.target instanceof HTMLElement && e.target.closest("a, button"))) dialog.current?.close();
        }}
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center gap-3 p-3">
            <p className="min-w-0 flex-1 truncate">{name}</p>
            <a href={`/api/photos/${id}/original`} download className="btn">
              <span>
                Download<span className="hidden sm:inline"> original</span>
              </span>
            </a>
            <button type="button" className="btn" onClick={() => dialog.current?.close()}>
              Close
            </button>
          </div>
          <div className="min-h-0 flex-1">
            {opened && (
              // eslint-disable-next-line @next/next/no-img-element -- private, already resized
              <img src={`/api/photos/${id}/preview`} alt={name} className="size-full object-contain" />
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
