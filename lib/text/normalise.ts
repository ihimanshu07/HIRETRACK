/**
 * Text normalisation for skill matching.
 *
 * The hard cases are the names with punctuation in them: `c++`, `c#`, `.net`,
 * `node.js`, `ci/cd`, `power bi`. Stripping all punctuation turns `c++` into
 * `c` and then matches every sentence containing the letter c; keeping all of
 * it means `node.js` never matches a résumé that wrote `nodejs`.
 *
 * So each term is reduced to two forms and indexed under both:
 *
 *   spaced   — punctuation becomes a space, except `+` and `#`, the only
 *              characters that distinguish one language from another
 *   compact  — the same with the spaces closed up, so `node js` and `nodejs`
 *              meet
 *
 * Matching compares n-grams of the text against both maps.
 */

/**
 * Lowercased, with punctuation reduced to single spaces. `+` and `#` survive.
 *
 *   `Node.js / Express` → `node js express`
 *   `C++`               → `c++`
 */
export function spacedForm(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    // Drop combining marks, so "café" and "cafe" are the same word.
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9+#]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

/** The spaced form with its spaces closed up: `node js` → `nodejs`. */
export function compactForm(value: string): string {
  return spacedForm(value).replace(/ /g, "");
}

/** Splits text into word tokens, keeping `c++` and `c#` whole. */
export function tokenise(text: string): string[] {
  const spaced = spacedForm(text);

  return spaced ? spaced.split(" ").filter(Boolean) : [];
}

/**
 * Every contiguous run of up to `maxLength` tokens, longest first.
 *
 * Longest-first matters: a document mentioning "amazon web services" should
 * resolve that phrase rather than matching "amazon" and "services" apart.
 */
export function ngrams(tokens: string[], maxLength: number): string[][] {
  const out: string[][] = [];

  for (let size = Math.min(maxLength, tokens.length); size >= 1; size -= 1) {
    for (let start = 0; start + size <= tokens.length; start += 1) {
      out.push(tokens.slice(start, start + size));
    }
  }

  return out;
}
