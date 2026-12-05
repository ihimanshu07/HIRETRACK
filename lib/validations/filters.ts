import { z } from "zod";

import { APPLICATION_SOURCES, APPLICATION_STATUSES } from "@/lib/applications/constants";

/**
 * The filter contract for the applications list.
 *
 * The URL is the state. A filtered list is a thing people bookmark, send to
 * themselves and reload, and holding the filters in React state alone would
 * make all three lose the view. It also means the back button does what it
 * looks like it does.
 *
 * Nothing here is ever rejected with an error. A query string arrives
 * hand-edited, truncated by a chat client or carried over from an older
 * version of the app, and answering a mangled URL with a 400 helps nobody —
 * so each parameter is validated on its own and a bad one is dropped while
 * the rest still apply. The parsed object, not the raw string, is what
 * reaches the database.
 */

/** Long enough for a company and a role; past that it is not a search. */
export const MAX_QUERY_CHARS = 100;

const querySchema = z.string().trim().min(1).max(MAX_QUERY_CHARS);
const statusSchema = z.enum(APPLICATION_STATUSES);
const sourceSchema = z.enum(APPLICATION_SOURCES);

/** `YYYY-MM-DD`, as an `<input type="date">` produces it. */
const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)), "not a real date");

export type ApplicationFilters = {
  q?: string;
  status?: (typeof APPLICATION_STATUSES)[number];
  source?: (typeof APPLICATION_SOURCES)[number];
  /** Applied on or after this date, inclusive, in the user's zone. */
  from?: string;
  /** Applied on or before this date, inclusive. */
  to?: string;
};

/** Next hands over `string | string[] | undefined`; take the first of a repeat. */
function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function take<T>(schema: z.ZodType<T>, value: string | string[] | undefined): T | undefined {
  const raw = first(value);

  if (raw === undefined) {
    return undefined;
  }

  const parsed = schema.safeParse(raw);

  return parsed.success ? parsed.data : undefined;
}

export function parseApplicationFilters(
  params: Record<string, string | string[] | undefined>,
): ApplicationFilters {
  const filters: ApplicationFilters = {
    q: take(querySchema, params.q),
    status: take(statusSchema, params.status),
    source: take(sourceSchema, params.source),
    from: take(dateSchema, params.from),
    to: take(dateSchema, params.to),
  };

  /*
   * A backwards range returns nothing, which looks like a bug in the app
   * rather than a mistake in the dates. Swapping is what the person meant.
   */
  if (filters.from && filters.to && filters.from > filters.to) {
    return { ...filters, from: filters.to, to: filters.from };
  }

  return filters;
}

/** True when any filter is actually narrowing the list. */
export function hasActiveFilters(filters: ApplicationFilters): boolean {
  return Object.values(filters).some((value) => value !== undefined);
}

/**
 * Back to a query string, dropping what is unset.
 *
 * Used for the filter bar's links and for the export URL, so the file you
 * download is the list you are looking at.
 */
export function filtersToSearchParams(filters: ApplicationFilters): URLSearchParams {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined) {
      params.set(key, value);
    }
  }

  return params;
}
