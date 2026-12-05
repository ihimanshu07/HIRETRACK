import { describe, expect, it } from "vitest";

import { findJobPosting, readPosting, splitPageTitle } from "./posting";

/**
 * The deterministic reader, which is the pass that does the work on most of
 * the market. The fixture below is the shape a Greenhouse, Lever, Ashby or
 * Workday page actually serves: a `JobPosting` block with typed fields, and
 * a page full of chrome around it.
 */

const JSON_LD_PAGE = `
<!doctype html>
<html>
  <head>
    <title>Senior Backend Engineer - Acme | Careers</title>
    <meta property="og:site_name" content="Acme Careers">
    <script type="application/ld+json">
    {
      "@context": "https://schema.org/",
      "@type": "JobPosting",
      "title": "Senior Backend Engineer",
      "hiringOrganization": { "@type": "Organization", "name": "Acme Robotics" },
      "jobLocation": {
        "@type": "Place",
        "address": {
          "@type": "PostalAddress",
          "addressLocality": "Bengaluru",
          "addressRegion": "Karnataka",
          "addressCountry": "IN"
        }
      },
      "baseSalary": {
        "@type": "MonetaryAmount",
        "currency": "INR",
        "value": { "@type": "QuantitativeValue", "minValue": 2400000, "maxValue": 3600000, "unitText": "YEAR" }
      },
      "description": "<p>We are hiring a backend engineer.</p><ul><li>Go and PostgreSQL</li><li>Kubernetes on AWS</li></ul>"
    }
    </script>
  </head>
  <body>
    <nav>Home Jobs Sign in</nav>
    <main><h1>Senior Backend Engineer</h1></main>
    <footer>Cookies Privacy</footer>
  </body>
</html>
`;

describe("findJobPosting", () => {
  it("finds a posting among other blocks", () => {
    const blocks = [{ "@type": "Organization" }, { "@type": "JobPosting", title: "SRE" }];

    expect(findJobPosting(blocks)).toEqual({ "@type": "JobPosting", title: "SRE" });
  });

  it("tolerates an array of types and a prefixed type", () => {
    expect(findJobPosting([{ "@type": ["Thing", "JobPosting"] }])).not.toBeNull();
    expect(findJobPosting([{ "@type": "https://schema.org/JobPosting" }])).not.toBeNull();
  });

  it("returns null when there is none", () => {
    expect(findJobPosting([{ "@type": "Organization" }])).toBeNull();
  });
});

describe("splitPageTitle", () => {
  it('reads "Role at Company"', () => {
    expect(splitPageTitle("Senior Backend Engineer at Acme")).toEqual({
      role: "Senior Backend Engineer",
      company: "Acme",
    });
  });

  it('reads "Role - Company"', () => {
    expect(splitPageTitle("Data Analyst - Globex")).toEqual({
      role: "Data Analyst",
      company: "Globex",
    });
  });

  it("strips the board's own prefix", () => {
    // Greenhouse serves exactly this.
    expect(splitPageTitle("Job Application for Software Engineer at Figma")).toEqual({
      role: "Software Engineer",
      company: "Figma",
    });
  });

  it("splits on the last 'at', so a dash in the role survives", () => {
    expect(
      splitPageTitle("Job Application for Software Engineer - Full Stack at Figma"),
    ).toEqual({ role: "Software Engineer - Full Stack", company: "Figma" });
  });

  it("splits on the last separator, not the first", () => {
    expect(splitPageTitle("[2027] Software Engineer, Early Career | Roblox")).toEqual({
      role: "[2027] Software Engineer, Early Career",
      company: "Roblox",
    });
  });

  it("drops board decoration from the end", () => {
    expect(splitPageTitle("Platform Engineer | Initech | Jobs").company).toBe("Initech");
    expect(splitPageTitle("Platform Engineer - Careers").role).toBe("Platform Engineer");
    expect(splitPageTitle("Platform Engineer - Careers").company).toBeUndefined();
  });

  it("gives a role alone when there is no separator", () => {
    expect(splitPageTitle("Software Engineer")).toEqual({ role: "Software Engineer" });
  });

  it("returns nothing for an empty title", () => {
    expect(splitPageTitle("")).toEqual({});
  });
});

describe("readPosting", () => {
  it("prefers the publisher's own structured fields", () => {
    const found = readPosting({ html: JSON_LD_PAGE });

    expect(found.role).toBe("Senior Backend Engineer");
    // The JSON-LD name wins over the og:site_name, which names the board.
    expect(found.company).toBe("Acme Robotics");
    expect(found.location).toBe("Bengaluru, Karnataka, IN");
    expect(found.salary).toEqual({ min: 2400000, max: 3600000, currency: "INR" });
  });

  it("renders the description's embedded HTML as text", () => {
    const found = readPosting({ html: JSON_LD_PAGE });

    expect(found.jobDescription).toContain("backend engineer");
    expect(found.jobDescription).toContain("• Go and PostgreSQL");
    expect(found.jobDescription).not.toContain("<li>");
  });

  it("marks structured fields as confident", () => {
    const found = readPosting({ html: JSON_LD_PAGE });

    expect(found.confident).toContain("role");
    expect(found.confident).toContain("company");
    expect(found.confident).toContain("salary");
    expect(found.confident).toContain("jobDescription");
  });

  it("reports remote work when the posting says so", () => {
    const html = `<script type="application/ld+json">{"@type":"JobPosting","jobLocationType":"TELECOMMUTE"}</script>`;

    expect(readPosting({ html }).location).toBe("Remote");
  });

  it("does not repeat a locality that equals its region", () => {
    const html = `<script type="application/ld+json">{"@type":"JobPosting","jobLocation":{"address":{"addressLocality":"Singapore","addressRegion":"Singapore"}}}</script>`;

    expect(readPosting({ html }).location).toBe("Singapore");
  });

  it("falls back to the title and the page body with no structured data", () => {
    const html = `
      <title>Staff Data Engineer at Globex</title>
      <main><p>${"Build pipelines in Python, Airflow and dbt on Snowflake. ".repeat(8)}</p></main>
    `;

    const found = readPosting({ html });

    expect(found.role).toBe("Staff Data Engineer");
    expect(found.company).toBe("Globex");
    expect(found.jobDescription).toContain("Airflow");
    // Nothing was stated, so nothing is claimed as confident.
    expect(found.confident).toEqual([]);
  });

  it("prefers the page body over a short meta description", () => {
    const html = `
      <meta name="description" content="A teaser line.">
      <main><p>${"We need a Rust engineer with Tokio experience. ".repeat(10)}</p></main>
    `;

    expect(readPosting({ html }).jobDescription).toContain("Tokio");
  });

  it("takes the employer from <title> when og:title is the bare role", () => {
    // The real shape of a Greenhouse page: og:title is the role alone, and
    // only <title> names the company.
    const html = `
      <title>Job Application for Software Engineer - Full Stack at Figma</title>
      <meta property="og:title" content="Software Engineer - Full Stack">
      <main><p>${"Build across the stack in TypeScript and Go. ".repeat(10)}</p></main>
    `;

    const found = readPosting({ html });

    expect(found.role).toBe("Software Engineer - Full Stack");
    expect(found.company).toBe("Figma");
  });

  it("reads pay out of prose when there is no baseSalary", () => {
    const html = `<main><p>${"Role detail. ".repeat(30)} The range is $140,000 - $180,000 per year.</p></main>`;

    expect(readPosting({ html }).salary).toEqual({
      min: 140000,
      max: 180000,
      currency: "USD",
    });
  });
});
