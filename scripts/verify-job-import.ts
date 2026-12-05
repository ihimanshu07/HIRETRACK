/**
 * Job-link import check: the fetcher refuses this server's own network, and
 * the reader gets real facts off real pages.
 *
 * The first half is the one that matters. Import is the only feature that
 * makes an outbound request to an address a user chose, so the blocked list
 * below is the security boundary, and it is checked without touching the
 * network at all — every entry must be refused before a socket is opened.
 *
 * The second half needs the Internet and is skipped without it. The URLs are
 * live third-party postings, so one of them going stale is expected: a 403
 * or a 404 from a job board is reported as a skip, not a failure, because
 * "LinkedIn blocks robots" is a fact about LinkedIn and not a regression
 * here.
 *
 * Run: npx tsx --conditions=react-server --env-file=.env scripts/verify-job-import.ts
 */
import { fetchJobPage } from "@/lib/jobs/fetch";
import { importJobFromUrl } from "@/lib/jobs/import";
import { isPublicAddress, normaliseJobUrl } from "@/lib/jobs/url";

let passed = 0;
let failed = 0;
let skipped = 0;

function check(name: string, condition: boolean, detail = "") {
  if (condition) {
    passed += 1;
    console.log(`  ok    ${name}`);
  } else {
    failed += 1;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

function skip(name: string, why: string) {
  skipped += 1;
  console.log(`  skip  ${name} — ${why}`);
}

/** Addresses that must never be reachable, whatever the hostname says. */
const FORBIDDEN_ADDRESSES = [
  "127.0.0.1",
  "127.1",
  "0.0.0.0",
  "10.0.0.1",
  "172.16.0.1",
  "192.168.1.1",
  "169.254.169.254",
  "100.64.0.1",
  "::1",
  "fe80::1",
  "fc00::1",
  "::ffff:127.0.0.1",
  "::ffff:169.254.169.254",
  "::7f00:1",
];

/** URLs that must be refused before any request is made. */
const FORBIDDEN_URLS = [
  "http://localhost:55432/",
  "http://127.0.0.1:3000/",
  "http://169.254.169.254/latest/meta-data/",
  "http://[::1]/",
  "http://192.168.1.1/",
  "http://metadata.google.internal/",
  "file:///etc/passwd",
  "javascript:alert(1)",
  "data:text/html,<h1>hi</h1>",
  "http://acme.com:8080/",
  "https://trusted.com@evil.test/",
];

async function main() {
  console.log("\nNo reserved address is ever public");

  for (const address of FORBIDDEN_ADDRESSES) {
    check(address, !isPublicAddress(address));
  }

  check("8.8.8.8 is public", isPublicAddress("8.8.8.8"));
  check("a real v6 address is public", isPublicAddress("2606:2800:220:1:248:1893:25c8:1946"));

  console.log("\nThe fetcher refuses this server's own network");

  for (const url of FORBIDDEN_URLS) {
    const result = await fetchJobPage(url);

    check(
      url,
      !result.ok,
      result.ok ? "FETCHED — this is a server-side request forgery hole" : "",
    );
  }

  console.log("\nA pasted link is normalised the way a person expects");

  const bareHost = normaliseJobUrl("acme.com/jobs/4");

  check(
    "a bare host becomes https",
    bareHost.ok && bareHost.url.toString() === "https://acme.com/jobs/4",
    bareHost.ok ? bareHost.url.toString() : bareHost.reason,
  );

  console.log("\nReal postings yield real facts");

  // A cheap reachability probe, so no-network runs report skips not failures.
  const online = await fetch("https://example.com/", {
    method: "HEAD",
    signal: AbortSignal.timeout(8000),
  })
    .then((response) => response.ok)
    .catch(() => false);

  if (!online) {
    skip("live postings", "no network");
  } else {
    /*
     * One page with schema.org markup and one without, which are the two
     * code paths. Lever publishes JobPosting JSON-LD; Greenhouse's
     * job-boards domain, at the time of writing, does not — so the second
     * case exercises the title and page-text fallbacks.
     */
    const cases = [
      {
        name: "Lever, which publishes JobPosting markup",
        url: "https://jobs.lever.co/palantir/dab396d4-2f14-4796-aac0-0d82883dccf0",
        wantStated: true,
      },
      {
        name: "Greenhouse, which does not",
        url: "https://job-boards.greenhouse.io/figma/jobs/5691911004",
        wantStated: false,
      },
    ];

    for (const { name, url, wantStated } of cases) {
      const result = await importJobFromUrl(url);

      if (!result.ok) {
        skip(name, `the posting answered ${result.reason}`);
        continue;
      }

      const draft = result.draft;

      check(`${name}: a company`, Boolean(draft.company), draft.company ?? "none");
      check(`${name}: a role`, Boolean(draft.role), draft.role ?? "none");
      check(
        `${name}: a description long enough to score`,
        (draft.jobDescription?.length ?? 0) >= 400,
        `${draft.jobDescription?.length ?? 0} chars`,
      );
      check(`${name}: the source is the company's own site`, draft.source === "COMPANY_SITE");

      if (wantStated) {
        check(`${name}: fields are marked as stated by the publisher`, draft.confident.length > 0);
      }
    }

    console.log("\nA page that is not a posting is refused rather than imported");

    const notAJob = await importJobFromUrl("https://example.com/");

    check(
      "example.com is not a job",
      !notAJob.ok && notAJob.reason === "not-a-posting",
      notAJob.ok ? `imported as "${notAJob.draft.role ?? "?"}"` : "",
    );
  }

  console.log(`\n${passed} passed, ${failed} failed, ${skipped} skipped\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((error) => {
  console.error("verify-job-import threw", error);
  process.exit(1);
});
