import { describe, expect, it, vi } from "vitest";
import {
  createPinnedLookup,
  UrlValidationError,
  validateUrl,
} from "../src/security/urlValidator.js";

describe("validateUrl", () => {
  it.each([
    "http://localhost",
    "http://service.localhost",
    "http://127.0.0.1",
    "http://10.1.2.3",
    "http://192.168.1.1",
    "http://[::1]",
    "http://0.0.0.0",
    "http://169.254.1.1",
    "http://[::ffff:127.0.0.1]",
  ])("rejects unsafe literal target %s", async (url) => {
    await expect(validateUrl(url)).rejects.toBeInstanceOf(UrlValidationError);
  });

  it("allows valid HTTPS and returns a DNS-pinned lookup", async () => {
    const resolver = vi.fn().mockResolvedValue([
      { address: "93.184.216.34", family: 4 },
    ]);
    const result = await validateUrl("https://example.com/health#fragment", { resolver });

    expect(result.normalizedUrl).toBe("https://example.com/health");
    expect(result.addresses).toEqual([{ address: "93.184.216.34", family: 4 }]);
    expect(resolver).toHaveBeenCalledWith("example.com", { all: true, verbatim: true });

    const lookup = vi.fn();
    result.lookup("example.com", {}, lookup);
    expect(lookup).toHaveBeenCalledWith(null, "93.184.216.34", 4);
  });

  it("rejects credentials and non-HTTP protocols", async () => {
    await expect(validateUrl("https://user:pass@example.com")).rejects.toThrow("no credentials");
    await expect(validateUrl("file:///etc/passwd")).rejects.toThrow("Only HTTP and HTTPS");
  });

  it("rejects a public hostname if any DNS answer is private", async () => {
    const resolver = vi.fn().mockResolvedValue([
      { address: "93.184.216.34", family: 4 },
      { address: "192.168.1.10", family: 4 },
    ]);
    await expect(validateUrl("https://mixed.example", { resolver }))
      .rejects.toThrow("not publicly routable");
  });

  it("only pins the validated hostname and supports all-address lookup", () => {
    const lookup = createPinnedLookup("example.com", [
      { address: "93.184.216.34", family: 4 },
      { address: "2606:2800:220:1:248:1893:25c8:1946", family: 6 },
    ]);
    const callback = vi.fn();
    lookup("example.com", { all: true }, callback);
    expect(callback).toHaveBeenCalledWith(null, [
      { address: "93.184.216.34", family: 4 },
      { address: "2606:2800:220:1:248:1893:25c8:1946", family: 6 },
    ]);
    expect(() => lookup("other.example", {}, vi.fn())).not.toThrow();
    const mismatchCallback = vi.fn();
    lookup("other.example", {}, mismatchCallback);
    expect(mismatchCallback.mock.calls[0][0]).toBeInstanceOf(UrlValidationError);
  });
});
