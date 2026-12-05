/**
 * The shape every server action returns.
 *
 * A discriminated union rather than throwing, because these are called from
 * forms: the client needs to tell "invalid input" (show it next to the field)
 * from "something broke" (show a banner) without parsing an error message.
 */
export type ActionSuccess<T> = { ok: true; data: T };

export type ActionFailure = {
  ok: false;
  /** Shown above the form. */
  message?: string;
  /** Keyed by field name, shown under the matching input. */
  fieldErrors?: Partial<Record<string, string>>;
};

export type ActionResult<T = null> = ActionSuccess<T> | ActionFailure;

export function success<T>(data: T): ActionSuccess<T> {
  return { ok: true, data };
}

export function failure(message: string): ActionFailure {
  return { ok: false, message };
}

/** First message per field, which is all a form displays. */
export function toFieldErrors(
  issues: readonly { path: readonly PropertyKey[]; message: string }[],
): Record<string, string> {
  const fieldErrors: Record<string, string> = {};

  for (const issue of issues) {
    const key = issue.path[0];

    if (typeof key === "string" && !fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }

  return fieldErrors;
}

export function invalid(
  issues: readonly { path: readonly PropertyKey[]; message: string }[],
): ActionFailure {
  return { ok: false, fieldErrors: toFieldErrors(issues) };
}

/**
 * Returned whenever a record is missing *or* belongs to someone else. The two
 * cases are deliberately indistinguishable: a different message would confirm
 * that an id exists, which is a quiet information leak.
 */
export function notFound(): ActionFailure {
  return { ok: false, message: "That record no longer exists." };
}
