import { describe, expect, it } from "vitest";

import { decodeEntities, extractJsonLd, extractMeta, htmlToMainText, htmlToText } from "./html";

describe("decodeEntities", () => {
  it("decodes the named entities a job advert uses", () => {
    expect(decodeEntities("R&amp;D &ndash; 24&nbsp;hours &hellip;")).toBe("R&D – 24 hours …");
  });

  it("decodes decimal and hex references", () => {
    expect(decodeEntities("&#8212; and &#x2014;")).toBe("— and —");
  });

  it("leaves an unknown name alone rather than mangling it", () => {
    expect(decodeEntities("&notarealentity;")).toBe("&notarealentity;");
  });

  it("ignores an out-of-range code point", () => {
    expect(decodeEntities("&#99999999;")).toBe("&#99999999;");
  });
});

describe("htmlToText", () => {
  it("drops scripts and styles with their contents", () => {
    const html = "<p>Role</p><script>var secret = 1;</script><style>p{color:red}</style>";

    expect(htmlToText(html)).toBe("Role");
  });

  it("does not leak the source of an unclosed script", () => {
    expect(htmlToText("<p>Role</p><script>var leaked = 1;")).toBe("Role");
  });

  it("keeps list items on separate lines with a bullet", () => {
    const text = htmlToText("<ul><li>Go</li><li>Kubernetes</li></ul>");

    expect(text).toBe("• Go\n• Kubernetes");
  });

  it("turns block tags into line breaks and never leaves more than a blank line", () => {
    // A paragraph break survives, because the posting's own structure is
    // worth keeping; a run of empty divs does not become a page of nothing.
    expect(htmlToText("<div>A</div>\n\n\n<div>   B   </div>")).toBe("A\n\nB");
    expect(htmlToText("<p>A</p><div></div><div></div><p>B</p>")).toBe("A\n\nB");
  });

  it("strips comments", () => {
    expect(htmlToText("<p>Role</p><!-- hidden note -->")).toBe("Role");
  });
});

describe("htmlToMainText", () => {
  it("prefers <main> and drops site chrome", () => {
    const html = `
      <nav>Home Jobs About Sign in</nav>
      <header>Acme Careers</header>
      <main><p>${"We are hiring a backend engineer. ".repeat(10)}</p></main>
      <footer>Privacy Cookies</footer>
    `;

    const text = htmlToMainText(html);

    expect(text).toContain("backend engineer");
    expect(text).not.toContain("Privacy");
    expect(text).not.toContain("Sign in");
  });

  it("falls back to the page when <main> holds almost nothing", () => {
    const html = `<main><div>Loading…</div></main><section>${"Real posting text. ".repeat(20)}</section>`;

    expect(htmlToMainText(html)).toContain("Real posting text");
  });

  it("reads a role=main region when there is no <main>", () => {
    const html = `<div role="main"><p>${"Senior data engineer wanted. ".repeat(10)}</p></div>`;

    expect(htmlToMainText(html)).toContain("data engineer");
  });
});

describe("extractJsonLd", () => {
  it("parses a single block", () => {
    const html = `<script type="application/ld+json">{"@type":"JobPosting","title":"SRE"}</script>`;

    expect(extractJsonLd(html)).toEqual([{ "@type": "JobPosting", title: "SRE" }]);
  });

  it("flattens an array and a @graph", () => {
    const html = `
      <script type="application/ld+json">[{"@type":"Organization","name":"Acme"}]</script>
      <script type="application/ld+json">{"@graph":[{"@type":"JobPosting","title":"SRE"}]}</script>
    `;

    const blocks = extractJsonLd(html);

    expect(blocks).toHaveLength(3);
    expect(blocks.some((b) => (b as { title?: string }).title === "SRE")).toBe(true);
  });

  it("skips a broken block and keeps the good one", () => {
    const html = `
      <script type="application/ld+json">{ not json at all }</script>
      <script type="application/ld+json">{"@type":"JobPosting","title":"SRE"}</script>
    `;

    expect(extractJsonLd(html)).toEqual([{ "@type": "JobPosting", title: "SRE" }]);
  });

  it("unwraps a CDATA guard", () => {
    const html = `<script type="application/ld+json">//<![CDATA[
      {"@type":"JobPosting","title":"SRE"}
    //]]></script>`;

    expect(extractJsonLd(html)).toEqual([{ "@type": "JobPosting", title: "SRE" }]);
  });

  it("ignores a script that is not ld+json", () => {
    expect(extractJsonLd(`<script type="text/javascript">{"a":1}</script>`)).toEqual([]);
  });
});

describe("extractMeta", () => {
  it("reads name and property under the same keys", () => {
    const html = `
      <title>Senior Engineer at Acme</title>
      <meta property="og:title" content="Senior Engineer">
      <meta name="description" content="Build things">
      <meta property='og:site_name' content='Acme'>
    `;

    const meta = extractMeta(html);

    expect(meta.get("title")).toBe("Senior Engineer at Acme");
    expect(meta.get("og:title")).toBe("Senior Engineer");
    expect(meta.get("description")).toBe("Build things");
    expect(meta.get("og:site_name")).toBe("Acme");
  });

  it("decodes entities in content", () => {
    const meta = extractMeta(`<meta name="description" content="R&amp;D team">`);

    expect(meta.get("description")).toBe("R&D team");
  });

  it("keeps the first of a duplicated tag", () => {
    const meta = extractMeta(
      `<meta name="description" content="first"><meta name="description" content="second">`,
    );

    expect(meta.get("description")).toBe("first");
  });
});
