/**
 * Time-zone arithmetic for the daily digest.
 *
 * "Due today" is a question about the user's calendar, not the server's, so
 * the digest needs the UTC instants that bound a given local day. JavaScript
 * has no API for that directly; `Intl.DateTimeFormat` is the only thing in the
 * platform that knows the zone's rules, so the offset is read back out of a
 * formatted date.
 */

const OFFSET_PARTS = {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
} as const;

/** The zone's offset from UTC at a given instant, in milliseconds. */
function offsetMs(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", { ...OFFSET_PARTS, timeZone }).formatToParts(
    instant,
  );

  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? "0");

  // `hour` comes back as 24 at midnight with hour12: false in some runtimes.
  const hour = value("hour") % 24;

  const asIfUtc = Date.UTC(
    value("year"),
    value("month") - 1,
    value("day"),
    hour,
    value("minute"),
    value("second"),
  );

  return asIfUtc - instant.getTime();
}

/** `{ year, month, day }` of an instant as seen in a zone. */
export function localDateParts(
  instant: Date,
  timeZone: string,
): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone,
  }).formatToParts(instant);

  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? "0");

  return { year: value("year"), month: value("month"), day: value("day") };
}

/**
 * The instant at which the local day containing `instant` begins.
 *
 * The offset is sampled twice: once at `instant`, then again at the candidate
 * midnight. On a day where the clocks change, the two differ and the second
 * reading is the correct one.
 */
export function startOfDayInZone(instant: Date, timeZone: string): Date {
  const { year, month, day } = localDateParts(instant, timeZone);
  const midnightAsUtc = Date.UTC(year, month - 1, day);

  const firstGuess = new Date(midnightAsUtc - offsetMs(instant, timeZone));

  return new Date(midnightAsUtc - offsetMs(firstGuess, timeZone));
}

/** The instant at which that local day ends (exclusive: the next midnight). */
export function endOfDayInZone(instant: Date, timeZone: string): Date {
  const start = startOfDayInZone(instant, timeZone);
  const nextDay = new Date(start.getTime() + 36 * 60 * 60 * 1000);

  return startOfDayInZone(nextDay, timeZone);
}

/**
 * Whether the runtime knows this zone. Guards a user-supplied string before
 * it reaches `Intl`, which throws on an unknown identifier.
 */
export function isValidTimeZone(timeZone: string): boolean {
  if (!timeZone) {
    return false;
  }

  try {
    new Intl.DateTimeFormat("en-US", { timeZone }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

/**
 * Zones to offer in the settings dropdown.
 *
 * `Intl.supportedValuesOf("timeZone")` returns canonical zone names only, and
 * on some ICU builds that excludes "UTC" — which is this app's default. Left
 * as-is, a user who switched zones could never switch back, so UTC is put at
 * the front explicitly. The names also vary by build (`Asia/Calcutta` on an
 * older ICU, `Asia/Kolkata` on a newer one); the settings form treats the list
 * as what to offer, not as what is valid, so either saves correctly.
 */
export function supportedTimeZones(): string[] {
  let zones: string[];

  try {
    zones = [...Intl.supportedValuesOf("timeZone")];
  } catch {
    // Very old runtimes lack supportedValuesOf.
    zones = [];
  }

  return ["UTC", ...zones.filter((zone) => zone !== "UTC")];
}

/** "4 Dec 2026, 09:00" as the user's own clock would read it. */
export function formatInZone(instant: Date, timeZone: string): string {
  const zone = isValidTimeZone(timeZone) ? timeZone : "UTC";

  return new Intl.DateTimeFormat("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: zone,
  }).format(instant);
}

/**
 * Reads an `<input type="datetime-local">` value as a wall-clock time in a
 * given zone, returning the instant it names.
 *
 * `new Date("2027-02-14T09:30")` would read the string in whatever zone the
 * runtime happens to be in — the browser's, or the server's. A reminder is
 * entered and displayed in the user's configured zone, so the conversion has
 * to name that zone explicitly or 09:30 becomes a different 09:30 depending on
 * who is looking.
 */
export function wallClockToInstant(value: string, timeZone: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?$/.exec(value.trim());

  if (!match) {
    return null;
  }

  const [, year, month, day, hour, minute, second] = match;

  const asIfUtc = Date.UTC(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
    Number(second ?? "0"),
  );

  if (Number.isNaN(asIfUtc)) {
    return null;
  }

  const zone = isValidTimeZone(timeZone) ? timeZone : "UTC";

  // Sampled twice, as in startOfDayInZone: the offset that applies is the one
  // at the resulting instant, not the one at the naive guess.
  const firstGuess = new Date(asIfUtc - offsetMs(new Date(asIfUtc), zone));
  const instant = new Date(asIfUtc - offsetMs(firstGuess, zone));

  return Number.isNaN(instant.getTime()) ? null : instant;
}

/** The inverse: `2027-02-14T09:30` as that instant reads in the zone. */
export function instantToWallClock(instant: Date, timeZone: string): string {
  const zone = isValidTimeZone(timeZone) ? timeZone : "UTC";

  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: zone,
  }).formatToParts(instant);

  const value = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "00";

  // hour12: false still yields "24" at midnight in some runtimes.
  const hour = String(Number(value("hour")) % 24).padStart(2, "0");

  return `${value("year")}-${value("month")}-${value("day")}T${hour}:${value("minute")}`;
}

/** "today" / "in 3 days" / "6 days ago", counted in calendar days in a zone. */
export function relativeDaysInZone(instant: Date, now: Date, timeZone: string): string {
  const zone = isValidTimeZone(timeZone) ? timeZone : "UTC";

  const a = localDateParts(now, zone);
  const b = localDateParts(instant, zone);

  const days = Math.round(
    (Date.UTC(b.year, b.month - 1, b.day) - Date.UTC(a.year, a.month - 1, a.day)) / 86_400_000,
  );

  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  if (days === -1) return "yesterday";

  return days > 0 ? `in ${days} days` : `${Math.abs(days)} days ago`;
}
