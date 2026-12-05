/**
 * Getting a pay range out of a posting.
 *
 * `Application.salaryMin` and `salaryMax` are documented as annual figures in
 * whole currency units, so everything here ends by annualising. That is the
 * part worth being careful about: an hourly rate stored as if it were a
 * salary turns £45 an hour into £45 a year, and the board would then show a
 * senior contract role as the worst-paid job on it.
 *
 * Two sources, in order of trust. A `baseSalary` in the page's own JSON-LD
 * is a publisher stating a figure in a typed field, and is believed. Free
 * text is a guess from prose and is only read when the structured field is
 * absent.
 *
 * Pure, so every pattern below is unit-testable.
 */

/** Multipliers onto a year. Hours assume 40 a week, days 5. */
const PERIOD_FACTOR: Record<string, number> = {
  HOUR: 2080,
  HOURLY: 2080,
  DAY: 260,
  DAILY: 260,
  WEEK: 52,
  WEEKLY: 52,
  BIWEEKLY: 26,
  SEMIMONTHLY: 24,
  MONTH: 12,
  MONTHLY: 12,
  QUARTER: 4,
  YEAR: 1,
  YEARLY: 1,
  ANNUAL: 1,
  ANNUALLY: 1,
};

const SYMBOL_CURRENCY: Record<string, string> = {
  "$": "USD",
  "US$": "USD",
  "C$": "CAD",
  "CA$": "CAD",
  "A$": "AUD",
  "AU$": "AUD",
  "NZ$": "NZD",
  "S$": "SGD",
  "HK$": "HKD",
  "R$": "BRL",
  "€": "EUR",
  "£": "GBP",
  "₹": "INR",
  "Rs": "INR",
  "Rs.": "INR",
  "₨": "INR",
  "¥": "JPY",
  "₩": "KRW",
  "₪": "ILS",
  "₺": "TRY",
  "₫": "VND",
  "₱": "PHP",
  "zł": "PLN",
  "R": "ZAR",
  "kr": "SEK",
  "CHF": "CHF",
  "Fr": "CHF",
};

export type SalaryRange = {
  min?: number;
  max?: number;
  currency?: string;
};

/**
 * A figure the board can show.
 *
 * The lower bound rejects a "salary" of 3 — usually a star rating or a
 * number of openings that a looser pattern swept up. The upper bound matches
 * the form's own ceiling so an import can never produce a value the user
 * cannot then save.
 */
const MIN_PLAUSIBLE_ANNUAL = 1_000;
const MAX_PLAUSIBLE_ANNUAL = 100_000_000;

function plausible(value: number): boolean {
  return (
    Number.isFinite(value) && value >= MIN_PLAUSIBLE_ANNUAL && value <= MAX_PLAUSIBLE_ANNUAL
  );
}

/** Round to whole units and keep only a believable pair. */
function finish(min: number | undefined, max: number | undefined, currency?: string): SalaryRange {
  const lo = min === undefined ? undefined : Math.round(min);
  const hi = max === undefined ? undefined : Math.round(max);

  const keepLo = lo !== undefined && plausible(lo) ? lo : undefined;
  const keepHi = hi !== undefined && plausible(hi) ? hi : undefined;

  // A reversed range is a parse error, not a fact about the job.
  if (keepLo !== undefined && keepHi !== undefined && keepHi < keepLo) {
    return { currency: keepLo || keepHi ? currency : undefined, min: keepHi, max: keepLo };
  }

  if (keepLo === undefined && keepHi === undefined) {
    return {};
  }

  return { min: keepLo, max: keepHi, currency };
}

function asNumber(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string") {
    const cleaned = Number.parseFloat(value.replace(/[,\s]/g, ""));

    return Number.isFinite(cleaned) ? cleaned : undefined;
  }

  return undefined;
}

function asCurrency(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }

  const code = value.trim().toUpperCase();

  if (/^[A-Z]{3}$/.test(code)) {
    return code;
  }

  return SYMBOL_CURRENCY[value.trim()];
}

/**
 * schema.org `baseSalary`, which is a `MonetaryAmount`.
 *
 * Tolerant about shape because publishers are: `value` may be a
 * `QuantitativeValue` with min and max, a `QuantitativeValue` with a single
 * `value`, or a bare number. The period lives on `unitText` and occasionally
 * on the amount itself.
 */
export function salaryFromJsonLd(baseSalary: unknown): SalaryRange {
  if (baseSalary === null || typeof baseSalary !== "object") {
    return {};
  }

  const amount = baseSalary as Record<string, unknown>;
  const currency = asCurrency(amount.currency) ?? asCurrency(amount.currencyCode);

  const value = amount.value;
  const quantitative =
    value !== null && typeof value === "object" ? (value as Record<string, unknown>) : undefined;

  const unit =
    (typeof quantitative?.unitText === "string" ? quantitative.unitText : undefined) ??
    (typeof amount.unitText === "string" ? amount.unitText : undefined) ??
    "YEAR";

  const factor = PERIOD_FACTOR[unit.trim().toUpperCase()] ?? 1;

  const rawMin = asNumber(quantitative?.minValue);
  const rawMax = asNumber(quantitative?.maxValue);
  const rawSingle = asNumber(quantitative?.value) ?? asNumber(value);

  if (rawMin === undefined && rawMax === undefined && rawSingle === undefined) {
    return {};
  }

  const scale = (n: number | undefined) => (n === undefined ? undefined : n * factor);

  // A single figure is stored as both ends: the posting named one number, and
  // inventing a spread around it would be making data up.
  if (rawMin === undefined && rawMax === undefined) {
    const one = scale(rawSingle);

    return finish(one, one, currency);
  }

  return finish(scale(rawMin), scale(rawMax), currency);
}

/** Indian postings quote lakhs per annum far more often than rupees. */
const LAKH = 100_000;
const CRORE = 10_000_000;

/**
 * A pay range from prose.
 *
 * Only the shapes that actually appear in postings, and each one has to
 * carry a currency marker or a period word to be accepted — a bare
 * "50,000 - 70,000" in the middle of a page about headcount is not a salary,
 * and guessing wrong here writes a wrong number onto the user's board.
 */
export function salaryFromText(text: string): SalaryRange {
  const haystack = text.replace(/\u00a0/g, " ").slice(0, 20_000);

  const symbols = Object.keys(SYMBOL_CURRENCY)
    .sort((a, b) => b.length - a.length)
    .map((symbol) => symbol.replace(/[.$]/g, "\\$&"))
    .join("|");

  const amount = String.raw`\d[\d,.\s]*`;
  const scaleWord = String.raw`(k|m|lakhs?|lacs?|lpa|crores?|cr)?`;

  /*
   * Lakhs first, because "₹12-18 LPA" would otherwise be read as twelve to
   * eighteen rupees. The unit can sit after either figure or only at the end.
   */
  const lakhRange = new RegExp(
    String.raw`(?:(${symbols})\s*)?(${amount})\s*(?:lakhs?|lacs?|lpa|l)?\s*(?:-|–|—|to)\s*(?:(?:${symbols})\s*)?(${amount})\s*(lakhs?|lacs?|lpa|crores?|cr)\b`,
    "i",
  );

  const lakh = lakhRange.exec(haystack);

  if (lakh) {
    const factor = /cr/i.test(lakh[4] ?? "") ? CRORE : LAKH;

    return finish(
      Number.parseFloat(lakh[2].replace(/[,\s]/g, "")) * factor,
      Number.parseFloat(lakh[3].replace(/[,\s]/g, "")) * factor,
      asCurrency(lakh[1] ?? "") ?? "INR",
    );
  }

  const unscale = (digits: string, scale: string | undefined, period: number): number => {
    const base = Number.parseFloat(digits.replace(/[,\s]/g, ""));
    const suffix = (scale ?? "").toLowerCase();

    const scaled =
      suffix === "k"
        ? base * 1_000
        : suffix === "m"
          ? base * 1_000_000
          : suffix.startsWith("lakh") || suffix.startsWith("lac") || suffix === "lpa"
            ? base * LAKH
            : suffix.startsWith("crore") || suffix === "cr"
              ? base * CRORE
              : base;

    return scaled * period;
  };

  const periodOf = (tail: string): number => {
    const found = /\b(hour|hr|day|week|month|mo|year|yr|annum|annual)\w*\b/i.exec(tail);

    if (!found) {
      return 1;
    }

    const word = found[1].toLowerCase();

    if (word === "hour" || word === "hr") return PERIOD_FACTOR.HOUR;
    if (word === "day") return PERIOD_FACTOR.DAY;
    if (word === "week") return PERIOD_FACTOR.WEEK;
    if (word === "month" || word === "mo") return PERIOD_FACTOR.MONTH;

    return 1;
  };

  // A range: "$120,000 – $150,000 per year", "£60k to £75k".
  const range = new RegExp(
    String.raw`(${symbols})\s*(${amount})\s*${scaleWord}\s*(?:-|–|—|to)\s*(?:(?:${symbols})\s*)?(${amount})\s*${scaleWord}([^\n]{0,30})`,
    "i",
  ).exec(haystack);

  if (range) {
    /*
     * Group numbering, since the currency alternations are non-capturing:
     * 1 symbol, 2 lower amount, 3 lower scale, 4 upper amount, 5 upper
     * scale, 6 the short tail the period word is looked for in.
     */
    const period = periodOf(range[6] ?? "");
    const currency = asCurrency(range[1]);
    // A scale word written only on the upper figure applies to both:
    // "60-75k" means sixty thousand to seventy-five thousand.
    const scale = range[3] || range[5];

    return finish(
      unscale(range[2], range[3] || scale, period),
      unscale(range[4], range[5] || scale, period),
      currency,
    );
  }

  // A single figure, which must say what period it is for to be believed.
  const single = new RegExp(
    String.raw`(${symbols})\s*(${amount})\s*${scaleWord}\s*(?:per|an|a|/)\s*(hour|hr|day|week|month|year|annum)`,
    "i",
  ).exec(haystack);

  if (single) {
    const period = periodOf(single[4] ?? "");
    const value = unscale(single[2], single[3], period);

    return finish(value, value, asCurrency(single[1]));
  }

  return {};
}
