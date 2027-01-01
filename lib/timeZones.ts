// Time zone sums for the Seestar page. Pure.

/** Minutes the zone is ahead of UTC at that moment. */
function offsetMinutes(zone: string, at: Date): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: zone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
  }).formatToParts(at);
  const n = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  return Math.round((Date.UTC(n("year"), n("month") - 1, n("day"), n("hour"), n("minute")) - at.getTime()) / 60000);
}

/** The moment it's this time of day in the zone, on the 15th of the month. 21.5 is 9:30 pm. */
export function zonedTime(zone: string, year: number, month: number, hour: number): Date {
  const asUtc = new Date(Date.UTC(year, month - 1, 15, 0, hour * 60));
  return new Date(asUtc.getTime() - offsetMinutes(zone, asUtc) * 60000);
}

/** "9:30 pm" */
export const timeIn = (zone: string, at: Date) =>
  new Intl.DateTimeFormat("en-AU", { timeZone: zone, hour: "numeric", minute: "2-digit" }).format(at);

/** The calendar date in the zone, as midnight UTC. */
export const dateIn = (zone: string, at: Date) =>
  new Date(`${new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(at)}T00:00:00Z`);

/** "Europe/London" gives "London". */
export const cityOf = (zone: string) => zone.split("/").pop()!.replaceAll("_", " ");
