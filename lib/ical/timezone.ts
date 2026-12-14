/**
 * Time zone helpers built on Intl (no dependencies).
 *
 * "Wall" times are stored as naive milliseconds: the clock reading encoded with
 * Date.UTC(...). That keeps calendar arithmetic (add a day, next Tuesday) free of
 * daylight-saving jumps. Converting to a real instant happens last, per zone.
 */

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(tz: string): Intl.DateTimeFormat {
  let f = formatters.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    formatters.set(tz, f);
  }
  return f;
}

/** Offset of `tz` from UTC at the instant `utcMs`, in milliseconds. */
export function tzOffsetMs(utcMs: number, tz: string): number {
  if (tz === "UTC") return 0;
  const parts: Record<string, number> = {};
  for (const p of formatter(tz).formatToParts(new Date(utcMs))) {
    if (p.type !== "literal") parts[p.type] = Number(p.value);
  }
  const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour === 24 ? 0 : parts.hour, parts.minute, parts.second);
  return asUtc - Math.floor(utcMs / 1000) * 1000;
}

/** The real instant for a wall-clock reading (naive ms) in `tz`. */
export function wallToUtc(naiveMs: number, tz: string): number {
  if (tz === "UTC") return naiveMs;
  const first = tzOffsetMs(naiveMs, tz);
  let utc = naiveMs - first;
  const second = tzOffsetMs(utc, tz);
  if (second !== first) {
    // Near a daylight-saving change: re-check with the corrected offset.
    const alt = naiveMs - second;
    utc = tzOffsetMs(alt, tz) === second ? alt : Math.min(utc, alt);
  }
  return utc;
}

/** Wall-clock reading (naive ms) of instant `utcMs` in `tz`. */
export function utcToWall(utcMs: number, tz: string): number {
  return utcMs + tzOffsetMs(utcMs, tz);
}

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** Outlook/Exchange calendars often use Windows zone names. The common ones: */
const WINDOWS_ZONES: Record<string, string> = {
  "Pacific Standard Time": "America/Los_Angeles",
  "Mountain Standard Time": "America/Denver",
  "US Mountain Standard Time": "America/Phoenix",
  "Central Standard Time": "America/Chicago",
  "Eastern Standard Time": "America/New_York",
  "Alaskan Standard Time": "America/Anchorage",
  "Hawaiian Standard Time": "Pacific/Honolulu",
  "Atlantic Standard Time": "America/Halifax",
  "GMT Standard Time": "Europe/London",
  "W. Europe Standard Time": "Europe/Berlin",
  "Romance Standard Time": "Europe/Paris",
  "Central Europe Standard Time": "Europe/Budapest",
  "E. Europe Standard Time": "Europe/Bucharest",
  "India Standard Time": "Asia/Kolkata",
  "China Standard Time": "Asia/Shanghai",
  "Tokyo Standard Time": "Asia/Tokyo",
  "AUS Eastern Standard Time": "Australia/Sydney",
  UTC: "UTC",
};

/** Turn a calendar's TZID into a usable IANA zone, or null if unknown. */
export function resolveTimeZone(tzid: string | undefined | null): string | null {
  if (!tzid) return null;
  const clean = tzid.replace(/^"|"$/g, "").replace(/^\/+/, "").trim();
  if (isValidTimeZone(clean)) return clean;
  if (WINDOWS_ZONES[clean]) return WINDOWS_ZONES[clean];
  // Some feeds prefix zones, e.g. "/mozilla.org/20050126_1/America/New_York".
  const tail = clean.split("/").slice(-2).join("/");
  if (isValidTimeZone(tail)) return tail;
  return null;
}
