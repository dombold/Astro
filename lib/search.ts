// Finds objects and images by name, number, date or person. Pure.

/** Lower-cased words without accents. Numbers are joined up: "M 8", "m-8" and "Messier 8" all give "m8". */
function wordsOf(text: string): string[] {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(
      /(?<![a-z])(messier|m|ngc|ic)[\s_-]*(\d+)/g,
      (_, catalogue: string, n: string) => ` ${catalogue === "messier" ? "m" : catalogue}${Number(n)} `,
    )
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

export type SearchEntry = { id: string; text: string };

/** The ids of the entries that have every word of the query, or null when there's nothing to search for. */
export function search(entries: SearchEntry[], query: string): Set<string> | null {
  const wanted = wordsOf(query);
  if (wanted.length === 0) return null;
  let found = entries.map((e) => {
    const words = wordsOf(e.text);
    // So "6334" finds "NGC 6334".
    return { id: e.id, words: new Set([...words, ...words.flatMap((w) => /^(?:m|ngc|ic)(\d+)$/.exec(w)?.[1] ?? [])]) };
  });
  for (const word of wanted) {
    const exact = found.filter((e) => e.words.has(word));
    // "M8" means M 8 and not M 83, and "8" isn't "83", but "ngc63" can still be half-typed.
    if (/^\d{1,2}$/.test(word) || (/\d/.test(word) && exact.length > 0)) found = exact;
    else found = found.filter((e) => [...e.words].some((w) => w.startsWith(word)));
  }
  return new Set(found.map((e) => e.id));
}
