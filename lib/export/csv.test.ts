import { describe, expect, it } from "vitest";

import { csvDocument, csvFilename, escapeCsvField, toCsv, UTF8_BOM } from "./csv";

describe("escapeCsvField", () => {
  it("leaves an ordinary value alone", () => {
    expect(escapeCsvField("Brightfold")).toBe("Brightfold");
  });

  it("writes null and undefined as an empty field", () => {
    expect(escapeCsvField(null)).toBe("");
    expect(escapeCsvField(undefined)).toBe("");
  });

  it("keeps a zero rather than treating it as absent", () => {
    expect(escapeCsvField(0)).toBe("0");
  });

  it("quotes a field containing a comma", () => {
    expect(escapeCsvField("Engineer, Platform")).toBe('"Engineer, Platform"');
  });

  it("quotes and doubles an embedded quote", () => {
    expect(escapeCsvField('They said "soon"')).toBe('"They said ""soon"""');
  });

  it("quotes a field containing a newline", () => {
    expect(escapeCsvField("line one\nline two")).toBe('"line one\nline two"');
  });

  /*
   * The injection cases. Each of these opens as a formula in Excel and
   * Sheets if it is written through unchanged.
   */
  it.each([
    ["=1+1", "'=1+1"],
    ["+1", "'+1"],
    ["-1", "'-1"],
    ["@SUM(A1)", "'@SUM(A1)"],
    ['=HYPERLINK("http://x","click")', `"'=HYPERLINK(""http://x"",""click"")"`],
  ])("neutralises %s", (input, expected) => {
    expect(escapeCsvField(input)).toBe(expected);
  });

  /*
   * A tab needs the apostrophe but not the quotes: it is not one of the
   * three characters RFC 4180 says must be quoted, and quoting it anyway
   * would put literal quote marks in the cell.
   */
  it("neutralises a leading tab without quoting the field", () => {
    expect(escapeCsvField("\t=1+1")).toBe("'\t=1+1");
  });

  /*
   * A negative number is the false positive this guard produces. Writing it
   * as text is the right trade — a spreadsheet still reads `'-5000` as -5000
   * when it is used in a sum, and the alternative is a rule that tries to
   * tell a number from a formula and gets it wrong in the other direction.
   */
  it("treats a negative number as text, deliberately", () => {
    expect(escapeCsvField(-5000)).toBe("'-5000");
  });

  it("does not touch a minus sign that is not leading", () => {
    expect(escapeCsvField("full-time")).toBe("full-time");
  });
});

describe("toCsv", () => {
  it("joins fields with commas and rows with CRLF", () => {
    expect(
      toCsv([
        ["Company", "Role"],
        ["Brightfold", "Analyst"],
      ]),
    ).toBe("Company,Role\r\nBrightfold,Analyst");
  });

  it("keeps empty rows as empty rows rather than dropping them", () => {
    expect(toCsv([["a"], [], ["b"]])).toBe("a\r\n\r\nb");
  });

  it("round-trips a value containing every troublesome character", () => {
    const nasty = 'a,b"c\nd';
    const line = toCsv([[nasty]]);

    expect(line).toBe('"a,b""c\nd"');
    // Unwrapping by hand is what a parser does: strip the quotes, halve the doubles.
    expect(line.slice(1, -1).replaceAll('""', '"')).toBe(nasty);
  });
});

describe("csvDocument", () => {
  it("starts with a BOM so Excel reads it as UTF-8", () => {
    expect(csvDocument([["résumé"]]).startsWith(UTF8_BOM)).toBe(true);
  });

  it("ends with a newline, as a text file should", () => {
    expect(csvDocument([["a"]])).toBe(`${UTF8_BOM}a\r\n`);
  });
});

describe("csvFilename", () => {
  it("stamps the date", () => {
    expect(csvFilename("hiretrack-applications", new Date("2026-12-05T10:00:00Z"))).toBe(
      "hiretrack-applications-2026-12-05.csv",
    );
  });

  it("strips anything a header or a shell would have to escape", () => {
    expect(csvFilename('My Stuff; rm -rf "/"', new Date("2026-01-02T00:00:00Z"))).toBe(
      "my-stuff--rm--rf-----2026-01-02.csv",
    );
  });
});
