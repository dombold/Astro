// Sunrise and sunset from the date and position, good to a minute or two. Pure.
// The "sunrise equation": https://en.wikipedia.org/wiki/Sunrise_equation

const DAY_MS = 86_400_000;
const J2000_MS = Date.UTC(2000, 0, 1, 12);
const rad = (degrees: number) => (degrees * Math.PI) / 180;

/** For the calendar date (as midnight UTC) at that place. Null where the Sun doesn't rise or set that day. */
export function sunTimes(date: Date, latitude: number, longitude: number): { sunrise: Date; sunset: Date } | null {
  const noon = (date.getTime() + DAY_MS / 2 - J2000_MS) / DAY_MS - longitude / 360;
  const anomaly = rad(357.5291 + 0.98560028 * noon);
  const centre = 1.9148 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly) + 0.0003 * Math.sin(3 * anomaly);
  const ecliptic = anomaly + rad(centre + 180 + 102.9372);
  const transit = noon + 0.0053 * Math.sin(anomaly) - 0.0069 * Math.sin(2 * ecliptic);
  const sinDeclination = Math.sin(ecliptic) * Math.sin(rad(23.4397));
  const cosHourAngle =
    (Math.sin(rad(-0.833)) - Math.sin(rad(latitude)) * sinDeclination) /
    (Math.cos(rad(latitude)) * Math.cos(Math.asin(sinDeclination)));
  if (Math.abs(cosHourAngle) > 1) return null;
  const halfDay = Math.acos(cosHourAngle) / (2 * Math.PI);
  const at = (days: number) => new Date(J2000_MS + days * DAY_MS);
  return { sunrise: at(transit - halfDay), sunset: at(transit + halfDay) };
}
