const dateFormat = new Intl.DateTimeFormat("en-AU", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** For date-only columns, which Prisma returns as midnight UTC. */
export const formatDate = (date: Date) => dateFormat.format(date);

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** "2 h 33 min" */
export function formatDuration(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  const h = Math.floor(minutes / 60);
  return [h && `${h} h`, minutes % 60 && `${minutes % 60} min`].filter(Boolean).join(" ") || "0 min";
}
