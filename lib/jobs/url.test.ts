import { describe, expect, it } from "vitest";

import { isObviouslyLocalHostname, isPublicAddress, normaliseJobUrl } from "./url";

/**
 * The security tests for job-link import.
 *
 * `isPublicAddress` is the single control standing between a user-supplied
 * URL and this server's own network, so the reserved ranges are checked one
 * by one rather than spot-checked. The IPv4-in-IPv6 cases matter most: they
 * are the usual way past a check that only understands one family.
 */

describe("normaliseJobUrl", () => {
  it("upgrades a bare host to https", () => {
    const result = normaliseJobUrl("acme.com/jobs/4");

    expect(result.ok).toBe(true);
    expect(result.ok && result.url.toString()).toBe("https://acme.com/jobs/4");
  });

  it("keeps an explicit http URL", () => {
    const result = normaliseJobUrl("http://acme.com/jobs/4");

    expect(result.ok && result.url.protocol).toBe("http:");
  });

  it("drops the fragment, which is never sent anyway", () => {
    const result = normaliseJobUrl("https://acme.com/jobs/4#apply");

    expect(result.ok && result.url.toString()).toBe("https://acme.com/jobs/4");
  });

  it.each([
    ["javascript:alert(1)"],
    ["data:text/html,<script>"],
    ["file:///etc/passwd"],
    ["ftp://acme.com/jobs"],
    ["gopher://acme.com/"],
  ])("refuses the %s scheme rather than rewriting it", (raw) => {
    const result = normaliseJobUrl(raw);

    expect(result.ok).toBe(false);
    expect(result.ok === false && result.reason).toBe("blocked");
  });

  it("refuses a port that is not 80 or 443", () => {
    expect(normaliseJobUrl("http://acme.com:55432/").ok).toBe(false);
    expect(normaliseJobUrl("https://acme.com:8080/").ok).toBe(false);
    expect(normaliseJobUrl("https://acme.com:443/").ok).toBe(true);
  });

  it("refuses credentials, which can hide the real host", () => {
    expect(normaliseJobUrl("https://trusted.com@evil.test/").ok).toBe(false);
  });

  it("refuses empty and oversized input", () => {
    expect(normaliseJobUrl("   ").ok).toBe(false);
    expect(normaliseJobUrl(`https://acme.com/${"a".repeat(2100)}`).ok).toBe(false);
  });
});

describe("isObviouslyLocalHostname", () => {
  it.each([
    ["localhost"],
    ["LOCALHOST"],
    ["db.localhost"],
    ["printer.local"],
    ["metadata.internal"],
    ["router.home.arpa"],
    ["intranet"],
  ])("recognises %s as not public", (host) => {
    expect(isObviouslyLocalHostname(host)).toBe(true);
  });

  it("leaves a real domain alone", () => {
    expect(isObviouslyLocalHostname("jobs.acme.com")).toBe(false);
    expect(isObviouslyLocalHostname("acme.com.")).toBe(false);
  });
});

describe("isPublicAddress", () => {
  it.each([
    ["8.8.8.8"],
    ["1.1.1.1"],
    ["93.184.216.34"],
    ["2606:2800:220:1:248:1893:25c8:1946"],
  ])("accepts the public address %s", (address) => {
    expect(isPublicAddress(address)).toBe(true);
  });

  it.each([
    ["0.0.0.0", "this network"],
    ["10.1.2.3", "private /8"],
    ["127.0.0.1", "loopback"],
    ["127.1", "short-form loopback"],
    ["100.64.0.1", "carrier NAT"],
    ["169.254.169.254", "cloud metadata"],
    ["172.16.0.1", "private /12"],
    ["172.31.255.255", "private /12 upper bound"],
    ["192.168.1.1", "private /16"],
    ["192.0.2.1", "documentation"],
    ["198.18.0.1", "benchmarking"],
    ["198.51.100.1", "documentation"],
    ["203.0.113.1", "documentation"],
    ["224.0.0.1", "multicast"],
    ["255.255.255.255", "broadcast"],
  ])("refuses %s (%s)", (address) => {
    expect(isPublicAddress(address)).toBe(false);
  });

  it("refuses the edges of the private /12 without over-refusing", () => {
    expect(isPublicAddress("172.15.255.255")).toBe(true);
    expect(isPublicAddress("172.32.0.1")).toBe(true);
  });

  it.each([
    ["::1", "IPv6 loopback"],
    ["::", "unspecified"],
    ["fc00::1", "unique local"],
    ["fd12:3456::1", "unique local"],
    ["fe80::1", "link-local"],
    ["ff02::1", "multicast"],
    ["2001:db8::1", "documentation"],
    ["64:ff9b::7f00:1", "NAT64"],
  ])("refuses %s (%s)", (address) => {
    expect(isPublicAddress(address)).toBe(false);
  });

  it("judges an IPv4-mapped address by its embedded IPv4", () => {
    expect(isPublicAddress("::ffff:127.0.0.1")).toBe(false);
    expect(isPublicAddress("::ffff:169.254.169.254")).toBe(false);
    expect(isPublicAddress("::ffff:10.0.0.1")).toBe(false);
    expect(isPublicAddress("::ffff:8.8.8.8")).toBe(true);
  });

  it("refuses an IPv4-compatible loopback written the long way", () => {
    expect(isPublicAddress("0:0:0:0:0:0:7f00:1")).toBe(false);
  });

  it("refuses anything it cannot parse", () => {
    expect(isPublicAddress("not-an-address")).toBe(false);
    expect(isPublicAddress("")).toBe(false);
    expect(isPublicAddress("999.1.1.1")).toBe(false);
  });

  it("ignores a zone index rather than being fooled by it", () => {
    expect(isPublicAddress("fe80::1%eth0")).toBe(false);
  });
});
