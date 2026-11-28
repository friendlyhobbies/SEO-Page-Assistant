import { describe, expect, it } from "vitest";
import { isBlockedHostname, normalizeUrl } from "@/lib/url-safety";

describe("url safety", () => {
  it("blocks localhost and private networks", () => {
    for (const h of ["localhost", "127.0.0.1", "10.0.0.5", "192.168.1.1", "172.16.0.1", "169.254.169.254", "[::1]", "2130706433"])
      expect(isBlockedHostname(h)).toBe(true);
  });
  it("allows public hosts", () => {
    expect(isBlockedHostname("example.com")).toBe(false);
    expect(isBlockedHostname("8.8.8.8")).toBe(false);
  });
  it("rejects invalid URLs and non-http schemes", () => {
    expect(normalizeUrl("not a url")).toBeNull();
    expect(normalizeUrl("ftp://example.com")).toBeNull();
    expect(normalizeUrl("example.com/page")?.toString()).toBe("https://example.com/page");
  });
});
