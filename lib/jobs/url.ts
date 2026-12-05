import { isIP } from "node:net";

import { ALLOWED_PORTS } from "./constants";

/**
 * Deciding whether a URL is safe for *this server* to fetch.
 *
 * Job-link import is the only feature in HireTrack that makes an outbound
 * request to an address a user chose, which makes it the only place where
 * server-side request forgery is possible at all. The threat is not abstract:
 * this code runs on Vercel, where `http://169.254.169.254/` is the instance
 * metadata service, and in development it runs on a laptop where
 * `http://localhost:55432/` is the database.
 *
 * So the rule is a deny-by-default one at the network layer, not a blocklist
 * of hostnames. A hostname is worthless as a control — `nip.io` resolves
 * anything to anything, and a DNS record can be changed after it is checked.
 * What is checked is the *address*: every IP the host resolves to must be
 * publicly routable, and the check is repeated on every redirect hop.
 *
 * Everything in this module is pure except `assertPublicHost`, which has to
 * ask the resolver. The split is deliberate so the range arithmetic — the
 * part that is easy to get subtly wrong — is unit-testable without DNS.
 */

/** Parsed and normalised, or a reason it is not usable. */
export type UrlCheck =
  | { ok: true; url: URL }
  | { ok: false; reason: "invalid-url" | "blocked" };

/**
 * Accepts what a person actually pastes and returns a real URL.
 *
 * A bare host is upgraded to https rather than rejected, matching the
 * behaviour of the `jobUrl` field on the application form — someone who
 * pastes `acme.com/jobs/4` means a website.
 */
export function normaliseJobUrl(raw: string): UrlCheck {
  const trimmed = raw.trim();

  if (trimmed.length === 0 || trimmed.length > 2048) {
    return { ok: false, reason: "invalid-url" };
  }

  // A scheme we are about to refuse anyway must not be rewritten into one we
  // accept: prefixing "javascript:alert(1)" with https:// would do that.
  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(trimmed);
  const candidate = hasScheme ? trimmed : `https://${trimmed}`;

  let url: URL;

  try {
    url = new URL(candidate);
  } catch {
    return { ok: false, reason: "invalid-url" };
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { ok: false, reason: "blocked" };
  }

  if (!ALLOWED_PORTS.has(url.port)) {
    return { ok: false, reason: "blocked" };
  }

  // Credentials in a fetched URL are a way to smuggle a different host past
  // a reader ("https://trusted.com@evil.test"), and no posting needs them.
  if (url.username !== "" || url.password !== "") {
    return { ok: false, reason: "blocked" };
  }

  if (url.hostname.length === 0) {
    return { ok: false, reason: "invalid-url" };
  }

  // The fragment is never sent to the server, so dropping it keeps the URL we
  // store identical to the one we actually requested.
  url.hash = "";

  return { ok: true, url };
}

/**
 * Hostnames that never denote a public server.
 *
 * This is a convenience, not the control — it short-circuits the obvious
 * cases before paying for a DNS lookup. The address check below is what
 * actually enforces the rule.
 */
const LOCAL_SUFFIXES = [".localhost", ".local", ".internal", ".home.arpa"];

export function isObviouslyLocalHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, "");

  if (host === "localhost" || host === "ip6-localhost" || host === "ip6-loopback") {
    return true;
  }

  // A single label with no dot is an intranet name, not a site on the web.
  if (!host.includes(".") && isIP(host) === 0) {
    return true;
  }

  return LOCAL_SUFFIXES.some((suffix) => host.endsWith(suffix));
}

/**
 * Whether an IPv4 address is outside every range reserved by IANA.
 *
 * Written as explicit ranges rather than a clever bitmask so each line can
 * be checked against the registry by eye.
 */
function isPublicIpv4(address: string): boolean {
  const parts = address.split(".").map(Number);

  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) {
    return false;
  }

  const [a, b] = parts as [number, number, number, number];

  if (a === 0) return false; // 0.0.0.0/8      this network
  if (a === 10) return false; // 10.0.0.0/8     private
  if (a === 127) return false; // 127.0.0.0/8    loopback
  if (a === 100 && b >= 64 && b <= 127) return false; // 100.64.0.0/10  carrier NAT
  if (a === 169 && b === 254) return false; // 169.254.0.0/16 link-local, and cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return false; // 172.16.0.0/12  private
  if (a === 192 && b === 0) return false; // 192.0.0.0/24 + 192.0.2.0/24 special use
  if (a === 192 && b === 168) return false; // 192.168.0.0/16 private
  if (a === 198 && (b === 18 || b === 19)) return false; // 198.18.0.0/15 benchmarking
  if (a === 198 && b === 51) return false; // 198.51.100.0/24 documentation
  if (a === 203 && b === 0) return false; // 203.0.113.0/24  documentation
  if (a >= 224) return false; // 224.0.0.0/4 multicast, 240.0.0.0/4 reserved

  return true;
}

/** Expand an IPv6 address to its eight 16-bit groups. */
function ipv6Groups(address: string): number[] | null {
  const zone = address.indexOf("%");
  const bare = (zone === -1 ? address : address.slice(0, zone)).toLowerCase();

  const [head = "", tail = "", ...rest] = bare.split("::");

  if (rest.length > 0) {
    return null;
  }

  const parse = (section: string) =>
    section.length === 0 ? [] : section.split(":").map((part) => Number.parseInt(part, 16));

  let left = parse(head);
  const right = parse(tail);

  /*
   * An IPv4-mapped or -embedded tail ("::ffff:127.0.0.1") is the classic way
   * past a v6-only check, so the dotted quad is converted into the two
   * groups it really is and judged by the v4 rules below.
   */
  const dotted = bare.match(/(\d{1,3}(?:\.\d{1,3}){3})$/);

  if (dotted) {
    const quad = dotted[1].split(".").map(Number);

    if (quad.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) {
      return null;
    }

    const embedded = [(quad[0] << 8) | quad[1], (quad[2] << 8) | quad[3]];
    const withoutQuad = bare.slice(0, bare.length - dotted[1].length).replace(/:$/, "");

    if (bare.includes("::")) {
      const [h = "", t = ""] = withoutQuad.split("::");
      left = parse(h);
      const rightGroups = [...parse(t), ...embedded];
      const fill = 8 - left.length - rightGroups.length;

      return fill < 0 ? null : [...left, ...Array<number>(fill).fill(0), ...rightGroups];
    }

    const groups = [...parse(withoutQuad), ...embedded];
    return groups.length === 8 ? groups : null;
  }

  if (!bare.includes("::")) {
    return left.length === 8 && left.every((part) => Number.isFinite(part)) ? left : null;
  }

  const fill = 8 - left.length - right.length;

  if (fill < 0) {
    return null;
  }

  const groups = [...left, ...Array<number>(fill).fill(0), ...right];

  return groups.every((part) => Number.isFinite(part) && part >= 0 && part <= 0xffff)
    ? groups
    : null;
}

/** Whether an IPv6 address is globally routable. */
function isPublicIpv6(address: string): boolean {
  const groups = ipv6Groups(address);

  if (groups === null) {
    return false;
  }

  const [g0, g1] = groups;

  /* The last two groups read as a dotted quad, for the two prefixes that
   * carry an IPv4 address inside an IPv6 one. */
  const embeddedIpv4 = () =>
    isPublicIpv4(
      [
        (groups[6] >> 8) & 0xff,
        groups[6] & 0xff,
        (groups[7] >> 8) & 0xff,
        groups[7] & 0xff,
      ].join("."),
    );

  // ::ffff:0:0/96, IPv4-mapped — "::ffff:127.0.0.1".
  if (groups.slice(0, 5).every((part) => part === 0) && groups[5] === 0xffff) {
    return embeddedIpv4();
  }

  /*
   * ::/96, IPv4-compatible — the deprecated form, and still accepted by
   * resolvers. "::7f00:1" is 127.0.0.1 written so that a check looking only
   * for "::1" misses it. The same arithmetic covers :: and ::1 themselves,
   * which become 0.0.0.0 and 0.0.0.1 and are refused by the 0.0.0.0/8 rule.
   */
  if (groups.slice(0, 6).every((part) => part === 0)) {
    return embeddedIpv4();
  }

  // 64:ff9b::/96, NAT64 — translates to a v4 address we have not checked.
  if (g0 === 0x0064 && g1 === 0xff9b) {
    return false;
  }

  if ((g0 & 0xfe00) === 0xfc00) return false; // fc00::/7  unique local
  if ((g0 & 0xffc0) === 0xfe80) return false; // fe80::/10 link-local
  if ((g0 & 0xff00) === 0xff00) return false; // ff00::/8  multicast
  if (g0 === 0x2001 && g1 === 0x0db8) return false; // 2001:db8::/32 documentation
  if (g0 === 0x0100 && g1 === 0x0000) return false; // 100::/64 discard-only

  return true;
}

/**
 * The one rule the whole module exists for: is this address on the Internet?
 *
 * Anything that is not recognisably a public unicast address is refused,
 * including addresses that fail to parse — an address we cannot reason about
 * is not one to connect to.
 */
export function isPublicAddress(address: string): boolean {
  const family = isIP(address);

  if (family === 4) {
    return isPublicIpv4(address);
  }

  if (family === 6) {
    return isPublicIpv6(address);
  }

  return false;
}
