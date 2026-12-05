import { describe, expect, it } from "vitest";

import { primaryLabel, sourceFromUrl } from "./source";

describe("primaryLabel", () => {
  it("reads the registrable label through subdomains", () => {
    expect(primaryLabel("in.indeed.com")).toBe("indeed");
    expect(primaryLabel("uk.linkedin.com")).toBe("linkedin");
    expect(primaryLabel("boards.greenhouse.io")).toBe("greenhouse");
  });

  it("handles a two-part public suffix", () => {
    expect(primaryLabel("indeed.co.uk")).toBe("indeed");
    expect(primaryLabel("careers.acme.com.au")).toBe("acme");
  });

  it("tolerates a trailing dot and odd casing", () => {
    expect(primaryLabel("LinkedIn.com.")).toBe("linkedin");
  });
});

describe("sourceFromUrl", () => {
  it("recognises the two boards that have their own enum value", () => {
    expect(sourceFromUrl("https://www.linkedin.com/jobs/view/123")).toBe("LINKEDIN");
    expect(sourceFromUrl("https://in.indeed.com/viewjob?jk=abc")).toBe("INDEED");
  });

  it("treats an applicant tracking system as the company's own site", () => {
    expect(sourceFromUrl("https://boards.greenhouse.io/acme/jobs/1")).toBe("COMPANY_SITE");
    expect(sourceFromUrl("https://jobs.lever.co/acme/abc")).toBe("COMPANY_SITE");
    expect(sourceFromUrl("https://acme.wd1.myworkdayjobs.com/en-US/acme/job/1")).toBe(
      "COMPANY_SITE",
    );
    expect(sourceFromUrl("https://jobs.ashbyhq.com/acme/1")).toBe("COMPANY_SITE");
  });

  it("recognises boards a person browses", () => {
    expect(sourceFromUrl("https://www.naukri.com/job-listings-123")).toBe("JOB_BOARD");
    expect(sourceFromUrl("https://www.glassdoor.com/job-listing/123")).toBe("JOB_BOARD");
    expect(sourceFromUrl("https://weworkremotely.com/remote-jobs/1")).toBe("JOB_BOARD");
  });

  it("recognises an agency", () => {
    expect(sourceFromUrl("https://www.hays.co.uk/job/123")).toBe("RECRUITER");
  });

  it("guesses a company site for an unknown host", () => {
    expect(sourceFromUrl("https://careers.acme.com/openings/4")).toBe("COMPANY_SITE");
  });

  it("returns OTHER rather than throwing on junk", () => {
    expect(sourceFromUrl("not a url")).toBe("OTHER");
  });
});
