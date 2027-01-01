// Works out which object a file or folder is of, and when it was taken, from its name. Pure.

export type SkyObjectName = { key: string; name: string };

const CATALOGUES = ["M", "NGC", "IC"] as const;

const DESIGNATION = /^\s*(M|NGC|IC)[\s_-]*(\d{1,5})(?!\d)/i;
/** The second of a pair: "NGC6334-6357" or "NGC 6334 and NGC 6357". */
const SECOND = /^[\s_-]*(?:(?:and|&|\+)[\s_-]*)?(M|NGC|IC)?[\s_-]*(\d{2,5})(?!\d)/i;

const OTHER_NAMES: Record<string, string> = { LUNAR: "Moon" };

function tidyName(text: string): string {
  return text
    .replace(/[\s_-]*\d{6,8}(?!\d).*$/, "") // the date, and anything after it ("_18092026_AW")
    .replace(/[\s_-]+/g, " ")
    .trim()
    .slice(0, 100);
}

/**
 * "M8-Lagoon_Nebula_0909026_V2.jpg" and "M8 - Lagoon Nebula" both give { key: "M8", name: "Lagoon Nebula" }.
 * Names without a catalogue number are keyed by the name itself. Null when there's nothing to go on.
 */
export function parseObject(text: string): SkyObjectName | null {
  const stem = text.replace(/\.(?:jpe?g|png|webp|avif|tiff?)$/i, "");
  const first = DESIGNATION.exec(stem);
  if (first) {
    const catalogue = first[1].toUpperCase();
    let key = `${catalogue}${Number(first[2])}`;
    let rest = stem.slice(first[0].length);
    const second = SECOND.exec(rest);
    if (second) {
      key += `+${(second[1] ?? catalogue).toUpperCase()}${Number(second[2])}`;
      rest = rest.slice(second[0].length);
    }
    return { key, name: tidyName(rest) };
  }
  const plain = tidyName(stem.replace(/^\d{4}-\d{2}-\d{2}(?:-\d{6})?[\s_-]*/, ""));
  if (!/\p{L}/u.test(plain)) return null;
  const name = OTHER_NAMES[plain.toUpperCase()] ?? plain;
  return { key: name.toUpperCase(), name };
}

/** "M 8", "NGC 6334 and NGC 6357", or null for objects without a catalogue number. */
export function designation(key: string): string | null {
  const parts = key.split("+");
  if (!parts.every((p) => /^(M|NGC|IC)\d+$/.test(p))) return null;
  return parts.map((p) => p.replace(/\d+/, " $&")).join(" and ");
}

/** "M 8 Lagoon Nebula": for titles and download names. */
export const fullName = (o: SkyObjectName) => [designation(o.key), o.name].filter(Boolean).join(" ");

/** Messier first, then NGC, then IC, each by number; everything else after, by name. */
export function compareObjects(a: SkyObjectName, b: SkyObjectName): number {
  const rank = (key: string): [number, number] => {
    const m = designation(key) ? /^(M|NGC|IC)(\d+)/.exec(key) : null;
    return m ? [CATALOGUES.indexOf(m[1] as (typeof CATALOGUES)[number]), Number(m[2])] : [CATALOGUES.length, 0];
  };
  const [ca, na] = rank(a.key);
  const [cb, nb] = rank(b.key);
  return ca - cb || na - nb || a.key.localeCompare(b.key);
}

function utcDate(year: number, month: number, day: number): Date | null {
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day && year >= 1990 && year < 2100 ? date : null;
}

/**
 * The date in a file name, as midnight UTC. Understands "20260908-193213" (Seestar), "2026-07-22",
 * "18092026", and "0909026", a day-month-year with a digit missing from the year.
 */
export function parseDate(text: string): Date | null {
  for (const [, y, m, d] of text.matchAll(/(?<!\d)(\d{4})-?(\d{2})-?(\d{2})(?!\d)/g)) {
    const date = utcDate(Number(y), Number(m), Number(d));
    if (date) return date;
  }
  for (const [, d, m, y] of text.matchAll(/(?<!\d)(\d{2})(\d{2})2?0(\d{2})(?!\d)/g)) {
    const date = utcDate(2000 + Number(y), Number(m), Number(d));
    if (date) return date;
  }
  return null;
}

/** Exposure from a name like "Light_M 8_30.0s_LP_20260908-193213.fit", in seconds. Null for stacks, which add up frames. */
export function exposureSeconds(fileName: string): number | null {
  if (/^stacked_/i.test(fileName)) return null;
  const m = /_(\d+(?:\.\d+)?)s_/i.exec(fileName);
  return m ? Number(m[1]) : null;
}
