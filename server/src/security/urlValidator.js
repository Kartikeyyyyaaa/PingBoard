import { lookup as dnsLookup } from "node:dns/promises";
import { isIP } from "node:net";
import ipaddr from "ipaddr.js";

export class UrlValidationError extends Error {
  constructor(message, code = "URL_NOT_ALLOWED") {
    super(message);
    this.name = "UrlValidationError";
    this.code = code;
  }
}

function stripBrackets(hostname) {
  return hostname.startsWith("[") && hostname.endsWith("]")
    ? hostname.slice(1, -1)
    : hostname;
}

function assertPublicAddress(address) {
  let parsed;
  try {
    parsed = ipaddr.parse(address);
  } catch {
    throw new UrlValidationError("Target resolved to an invalid IP address", "DNS_RESOLUTION_FAILED");
  }
  if (parsed.kind() === "ipv6" && parsed.isIPv4MappedAddress()) {
    throw new UrlValidationError("IPv4-mapped IPv6 addresses are not allowed");
  }
  if (parsed.range() !== "unicast") {
    throw new UrlValidationError("Target IP address is not publicly routable");
  }
  return parsed;
}

function assertSafeHostname(hostname) {
  const normalized = stripBrackets(hostname).toLowerCase().replace(/\.$/, "");
  if (normalized === "localhost" || normalized.endsWith(".localhost")) {
    throw new UrlValidationError("Localhost targets are not allowed");
  }

  if (isIP(normalized)) {
    assertPublicAddress(normalized);
    return normalized;
  }

  if (
    normalized.length > 253
    || !normalized
      .split(".")
      .every((label) => (
        label.length > 0
        && label.length <= 63
        && /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(label)
      ))
  ) {
    throw new UrlValidationError("Invalid target hostname");
  }
  return normalized;
}

export function createPinnedLookup(hostname, addresses) {
  const expectedHostname = stripBrackets(hostname).toLowerCase().replace(/\.$/, "");
  const pinnedAddresses = addresses.map((address) => {
    const parsed = assertPublicAddress(address.address ?? address);
    return {
      address: address.address ?? address,
      family: address.family ?? (parsed.kind() === "ipv4" ? 4 : 6),
    };
  });

  return (requestedHostname, options, callback) => {
    if (typeof options === "function") {
      callback = options;
      options = {};
    }
    const requested = stripBrackets(requestedHostname).toLowerCase().replace(/\.$/, "");
    if (requested !== expectedHostname) {
      callback(new UrlValidationError("DNS lookup hostname does not match validated target"));
      return;
    }
    if (options?.all) {
      callback(null, pinnedAddresses);
      return;
    }
    const selected = pinnedAddresses[0];
    callback(null, selected.address, selected.family);
  };
}

export async function validateUrl(input, { resolver = dnsLookup } = {}) {
  let url;
  try {
    url = new URL(input);
  } catch {
    throw new UrlValidationError("A valid absolute URL is required");
  }

  if (!["http:", "https:"].includes(url.protocol)) {
    throw new UrlValidationError("Only HTTP and HTTPS URLs are allowed");
  }
  if (!url.hostname || url.username || url.password) {
    throw new UrlValidationError("URL must have a hostname and no credentials");
  }

  const hostname = assertSafeHostname(url.hostname);
  let addresses;
  if (isIP(hostname)) {
    const parsed = assertPublicAddress(hostname);
    addresses = [{ address: hostname, family: parsed.kind() === "ipv4" ? 4 : 6 }];
  } else {
    try {
      addresses = await resolver(hostname, { all: true, verbatim: true });
    } catch {
      throw new UrlValidationError("Target hostname could not be resolved", "DNS_RESOLUTION_FAILED");
    }
    if (!Array.isArray(addresses) || addresses.length === 0) {
      throw new UrlValidationError("Target hostname has no IP addresses", "DNS_RESOLUTION_FAILED");
    }
    for (const address of addresses) assertPublicAddress(address.address ?? address);
  }

  url.hash = "";
  return {
    normalizedUrl: url.href,
    hostname,
    addresses,
    lookup: createPinnedLookup(hostname, addresses),
  };
}
