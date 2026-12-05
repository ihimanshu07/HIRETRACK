/**
 * Formatting helpers.
 *
 * Locale and time zone are pinned rather than left to the environment: these
 * run on the server and again in the browser, and a value that formats
 * differently in the two places is a hydration mismatch. Dates in this app are
 * calendar dates stored at UTC midnight, so UTC is also the correct reading.
 */
const LOCALE = "en-US";

const dateFormatter = new Intl.DateTimeFormat(LOCALE, {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const dateTimeFormatter = new Intl.DateTimeFormat(LOCALE, {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "UTC",
});

export function formatDate(value: Date | string | null | undefined): string {
  if (!value) {
    return "—";
  }

  const date = value instanceof Date ? value : new Date(value);

  return Number.isNaN(date.getTime()) ? "—" : dateFormatter.format(date);
}

export function formatDateTime(value: Date | string | null | undefined): string {
  if (!value) {
    return "—";
  }

  const date = value instanceof Date ? value : new Date(value);

  return Number.isNaN(date.getTime()) ? "—" : dateTimeFormatter.format(date);
}

/** `2026-03-04`, the value an `<input type="date">` expects. */
export function toDateInputValue(value: Date | string | null | undefined): string {
  if (!value) {
    return "";
  }

  const date = value instanceof Date ? value : new Date(value);

  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
}

const MS_PER_DAY = 86_400_000;

/** Whole days between two calendar dates, ignoring the time of day. */
export function daysBetween(from: Date, to: Date): number {
  const a = Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate());
  const b = Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), to.getUTCDate());

  return Math.round((b - a) / MS_PER_DAY);
}

/** "today", "in 3 days", "6 days ago". */
export function formatRelativeDays(value: Date | string, now: Date = new Date()): string {
  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  const days = daysBetween(now, date);

  if (days === 0) {
    return "today";
  }

  if (days === 1) {
    return "tomorrow";
  }

  if (days === -1) {
    return "yesterday";
  }

  return days > 0 ? `in ${days} days` : `${Math.abs(days)} days ago`;
}

/**
 * "$120k – $150k", "from $120k", "up to $150k", or null when neither bound is
 * known. Thousands are abbreviated because a board card has no room for
 * "$120,000 – $150,000".
 */
export function formatSalaryRange(
  min: number | null | undefined,
  max: number | null | undefined,
  currency: string,
): string | null {
  if (min == null && max == null) {
    return null;
  }

  const format = (amount: number) => {
    const compact = new Intl.NumberFormat(LOCALE, {
      style: "currency",
      currency,
      notation: "compact",
      maximumFractionDigits: amount < 10_000 ? 1 : 0,
    });

    try {
      return compact.format(amount);
    } catch {
      // An unknown 3-letter code would throw; fall back to a plain number.
      return `${currency} ${amount.toLocaleString(LOCALE)}`;
    }
  };

  if (min != null && max != null) {
    return min === max ? format(min) : `${format(min)} – ${format(max)}`;
  }

  return min != null ? `from ${format(min)}` : `up to ${format(max as number)}`;
}
