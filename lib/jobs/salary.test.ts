import { describe, expect, it } from "vitest";

import { salaryFromJsonLd, salaryFromText } from "./salary";

/**
 * The thing being guarded here is the annualisation. `salaryMin` and
 * `salaryMax` are documented as annual figures, so an hourly rate stored raw
 * would put "£45" on a card next to jobs paying six figures.
 */

describe("salaryFromJsonLd", () => {
  it("reads a yearly range", () => {
    expect(
      salaryFromJsonLd({
        "@type": "MonetaryAmount",
        currency: "USD",
        value: { "@type": "QuantitativeValue", minValue: 120000, maxValue: 150000, unitText: "YEAR" },
      }),
    ).toEqual({ min: 120000, max: 150000, currency: "USD" });
  });

  it("annualises an hourly rate", () => {
    expect(
      salaryFromJsonLd({
        currency: "GBP",
        value: { minValue: 45, maxValue: 60, unitText: "HOUR" },
      }),
    ).toEqual({ min: 93600, max: 124800, currency: "GBP" });
  });

  it("annualises a monthly rate", () => {
    expect(
      salaryFromJsonLd({ currency: "EUR", value: { value: 5000, unitText: "MONTH" } }),
    ).toEqual({ min: 60000, max: 60000, currency: "EUR" });
  });

  it("stores a single figure as both ends rather than inventing a spread", () => {
    expect(salaryFromJsonLd({ currency: "USD", value: 140000 })).toEqual({
      min: 140000,
      max: 140000,
      currency: "USD",
    });
  });

  it("assumes a year when no period is stated", () => {
    expect(
      salaryFromJsonLd({ currency: "INR", value: { minValue: 1800000, maxValue: 2400000 } }),
    ).toEqual({ min: 1800000, max: 2400000, currency: "INR" });
  });

  it("corrects a reversed range", () => {
    const result = salaryFromJsonLd({
      currency: "USD",
      value: { minValue: 150000, maxValue: 120000 },
    });

    expect(result.min).toBe(120000);
    expect(result.max).toBe(150000);
  });

  it("reads a currency symbol where a code was expected", () => {
    expect(salaryFromJsonLd({ currency: "£", value: 70000 }).currency).toBe("GBP");
  });

  it("drops an implausibly small figure", () => {
    expect(salaryFromJsonLd({ currency: "USD", value: 12 })).toEqual({});
  });

  it("returns nothing for junk", () => {
    expect(salaryFromJsonLd(null)).toEqual({});
    expect(salaryFromJsonLd("competitive")).toEqual({});
    expect(salaryFromJsonLd({ currency: "USD" })).toEqual({});
  });
});

describe("salaryFromText", () => {
  it("reads a dollar range", () => {
    expect(salaryFromText("Compensation: $120,000 - $150,000 per year")).toEqual({
      min: 120000,
      max: 150000,
      currency: "USD",
    });
  });

  it("applies a k suffix written only on the second figure", () => {
    expect(salaryFromText("Salary £60-75k depending on experience")).toEqual({
      min: 60000,
      max: 75000,
      currency: "GBP",
    });
  });

  it("annualises an hourly range found in prose", () => {
    expect(salaryFromText("Rate: $50 - $65 per hour")).toEqual({
      min: 104000,
      max: 135200,
      currency: "USD",
    });
  });

  it("reads lakhs per annum", () => {
    expect(salaryFromText("CTC: ₹12 - 18 LPA")).toEqual({
      min: 1200000,
      max: 1800000,
      currency: "INR",
    });
  });

  it("reads crores", () => {
    expect(salaryFromText("Package of 1 - 1.5 crore for the right candidate")).toEqual({
      min: 10000000,
      max: 15000000,
      currency: "INR",
    });
  });

  it("reads a single figure that names its period", () => {
    expect(salaryFromText("We pay €85,000 per year")).toEqual({
      min: 85000,
      max: 85000,
      currency: "EUR",
    });
  });

  it("ignores a bare number with no currency and no period", () => {
    expect(salaryFromText("We are a team of 50,000 - 70,000 people worldwide")).toEqual({});
  });

  it("ignores funding and revenue figures", () => {
    expect(salaryFromText("We raised $50 million in Series C funding last year")).toEqual({});
  });

  it("returns nothing when pay is not stated", () => {
    expect(salaryFromText("Competitive salary and equity, plus unlimited leave.")).toEqual({});
  });
});
