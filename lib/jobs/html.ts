/**
 * Reading a job page without a DOM.
 *
 * HireTrack has no HTML parser, and this does not add one. That is a
 * deliberate choice rather than stubbornness: the three things this feature
 * needs from a page — the JSON-LD blocks, a handful of meta tags, and the
 * visible prose — are each a shallow extraction, and a parser would be a
 * dependency with a network-facing attack surface earning its keep on
 * about sixty lines of work.
 *
 * What this is not is a general HTML parser, and nothing here should be
 * reused as one. It is a set of tolerant extractions over a string that is
 * assumed to be malformed, hostile, or both. Everything is pure, so all of
 * it is unit-testable.
 */

/** Tags whose contents are never visible prose. */
const INVISIBLE = ["script", "style", "noscript", "svg", "template", "iframe", "head"];

/**
 * Tags that imply a line break.
 *
 * `li` is deliberately absent: it is handled separately below, where the
 * opening tag becomes a bullet. Leaving it here too would make the closing
 * tag add a second newline and double-space every requirements list.
 */
const BLOCK =
  "address|article|aside|blockquote|br|dd|div|dl|dt|fieldset|figcaption|figure|footer|form|h[1-6]|header|hr|main|nav|ol|p|pre|section|table|tbody|td|tfoot|th|thead|tr|ul";

/**
 * The named entities worth knowing.
 *
 * Not the full set — that is 2,000 names and a job advert uses nine of
 * them. Anything else numeric is decoded properly below, and an unknown name
 * is left as written, which reads better than a mangled guess.
 */
const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  hellip: "…",
  bull: "•",
  middot: "·",
  eacute: "é",
  trade: "™",
  reg: "®",
  copy: "©",
  euro: "€",
  pound: "£",
  yen: "¥",
  deg: "°",
};

export function decodeEntities(value: string): string {
  return value.replace(/&(#x?[0-9a-f]+|[a-z][a-z0-9]*);?/gi, (whole, body: string) => {
    if (body.startsWith("#")) {
      const digits = body.slice(1);
      const code = digits.startsWith("x") || digits.startsWith("X")
        ? Number.parseInt(digits.slice(1), 16)
        : Number.parseInt(digits, 10);

      // Surrogates and out-of-range values would throw; a lone control
      // character is noise either way.
      if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) {
        return whole;
      }

      try {
        return String.fromCodePoint(code);
      } catch {
        return whole;
      }
    }

    return ENTITIES[body.toLowerCase()] ?? whole;
  });
}

/** Drop the elements whose contents are not prose, contents and all. */
function removeInvisible(html: string): string {
  let out = html;

  for (const tag of INVISIBLE) {
    out = out.replace(new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}\\s*>`, "gi"), " ");
    // An unclosed <script> would otherwise leak its source into the text.
    out = out.replace(new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*$`, "i"), " ");
  }

  return out;
}

/**
 * Collapse whitespace the way a reader sees it.
 *
 * Runs of blank lines become one, so a page built from deeply nested divs
 * does not arrive as a column of empty space, and trailing spaces go so that
 * the character count means something.
 */
export function tidyText(raw: string): string {
  return raw
    .replace(/\r\n?/g, "\n")
    .replace(/[^\S\n]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Everything a reader would see, as plain text. */
export function htmlToText(html: string): string {
  const withoutInvisible = removeInvisible(html);

  const broken = withoutInvisible
    // Keep list items distinguishable once the tags are gone.
    .replace(/<li\b[^>]*>/gi, "\n• ")
    .replace(new RegExp(`<\\/?(?:${BLOCK})\\b[^>]*>`, "gi"), "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");

  return tidyText(decodeEntities(broken));
}

/**
 * The main content, with site chrome removed.
 *
 * A job page is mostly navigation, cookie banners and "similar jobs". Those
 * live in recognisable landmarks, so dropping them first produces a much
 * better description than reading the whole document — and when the removal
 * leaves too little behind, the caller still has the full text to fall back
 * on.
 */
export function htmlToMainText(html: string): string {
  const stripped = ["nav", "header", "footer", "aside"].reduce(
    (acc, tag) =>
      acc.replace(new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}\\s*>`, "gi"), " "),
    removeInvisible(html),
  );

  /*
   * Prefer an explicit main region when the page offers one. `<main>` and
   * role="main" are the two spellings in practice, and a job board that uses
   * either has told us exactly where the posting is.
   */
  const main =
    /<main\b[^>]*>([\s\S]*?)<\/main\s*>/i.exec(stripped)?.[1] ??
    /<(\w+)\b[^>]*role=["']main["'][^>]*>([\s\S]*?)<\/\1\s*>/i.exec(stripped)?.[2] ??
    null;

  const candidate = htmlToText(main ?? stripped);
  const whole = htmlToText(stripped);

  // A `<main>` holding a spinner is worse than the page around it.
  return candidate.length >= 200 || candidate.length >= whole.length ? candidate : whole;
}

/**
 * Every JSON-LD block on the page, parsed.
 *
 * Invalid blocks are skipped rather than failing the page: it is common for
 * one of four blocks to be broken, and the others are still worth having.
 * `@graph` is flattened because publishers use it interchangeably with a
 * bare array.
 */
export function extractJsonLd(html: string): unknown[] {
  const blocks: unknown[] = [];
  const pattern =
    /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script\s*>/gi;

  for (const match of html.matchAll(pattern)) {
    const body = match[1]?.trim();

    if (!body) {
      continue;
    }

    let parsed: unknown;

    try {
      // Some publishers wrap the block in an HTML comment or a CDATA guard.
      parsed = JSON.parse(
        body
          .replace(/^<!--/, "")
          .replace(/-->$/, "")
          .replace(/^\/\/\s*<!\[CDATA\[/, "")
          .replace(/\/\/\s*\]\]>$/, "")
          .trim(),
      );
    } catch {
      continue;
    }

    const flatten = (value: unknown): void => {
      if (Array.isArray(value)) {
        for (const item of value) {
          flatten(item);
        }

        return;
      }

      if (value !== null && typeof value === "object") {
        const graph = (value as { "@graph"?: unknown })["@graph"];

        if (graph !== undefined) {
          flatten(graph);
        }

        blocks.push(value);
      }
    };

    flatten(parsed);
  }

  return blocks;
}

/** Attribute lookup on a single tag's source. */
function attr(tag: string, name: string): string | undefined {
  const match = new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s"'>]+))`, "i").exec(tag);

  return match ? (match[2] ?? match[3] ?? match[4]) : undefined;
}

/**
 * The meta tags, keyed by `name` or `property`, plus `<title>`.
 *
 * Both attributes land in the same map because publishers use them
 * interchangeably for the same facts, and callers want `og:title` without
 * caring which spelling this particular page chose.
 */
export function extractMeta(html: string): Map<string, string> {
  const found = new Map<string, string>();

  for (const match of html.matchAll(/<meta\b[^>]*>/gi)) {
    const tag = match[0];
    const key = (attr(tag, "property") ?? attr(tag, "name"))?.trim().toLowerCase();
    const content = attr(tag, "content");

    if (key && content && !found.has(key)) {
      found.set(key, tidyText(decodeEntities(content)));
    }
  }

  const title = /<title\b[^>]*>([\s\S]*?)<\/title\s*>/i.exec(html)?.[1];

  if (title) {
    const text = tidyText(decodeEntities(title));

    if (text.length > 0) {
      found.set("title", text);
    }
  }

  return found;
}
