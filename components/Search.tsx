"use client";

import { useSearchParams } from "next/navigation";
import { type ReactNode, createContext, useContext, useEffect, useId, useMemo, useState } from "react";
import { plural } from "@/lib/format";
import { type SearchEntry, search } from "@/lib/search";

const FoundIds = createContext<Set<string> | null>(null);

type Props = {
  label: string;
  placeholder: string;
  /** What's being counted, e.g. "image". */ noun: string;
  entries: SearchEntry[];
  children: ReactNode;
};

/** A search box that filters the <Found> parts of its children as you type. */
export default function Search({ label, placeholder, noun, entries, children }: Props) {
  const inputId = useId();
  // Kept in the address, so going back to the page keeps the search.
  const [query, setQuery] = useState(useSearchParams().get("q") ?? "");
  const found = useMemo(() => search(entries, query), [entries, query]);

  useEffect(() => {
    const timer = setTimeout(() => {
      const url = new URL(window.location.href);
      if ((url.searchParams.get("q") ?? "") === query) return;
      if (query) url.searchParams.set("q", query);
      else url.searchParams.delete("q");
      window.history.replaceState(null, "", url);
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  return (
    <FoundIds value={found}>
      <div role="search" className="mt-6 max-w-xl">
        <label htmlFor={inputId} className="mb-1 block font-medium">
          {label}
        </label>
        <input
          id={inputId}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={placeholder}
          autoComplete="off"
          className="input w-full"
        />
        <p role="status" className="mt-2 min-h-6 text-dim">
          {found &&
            (found.size > 0
              ? `${plural(found.size, noun)} found`
              : `Nothing found for "${query.trim()}". Try an M or NGC number, a name or a date.`)}
        </p>
      </div>
      {children}
    </FoundIds>
  );
}

/** Shows its children unless a search has ruled out every one of these ids. */
export function Found({ ids, children }: { ids: string[]; children: ReactNode }) {
  const found = useContext(FoundIds);
  return !found || ids.some((id) => found.has(id)) ? children : null;
}
