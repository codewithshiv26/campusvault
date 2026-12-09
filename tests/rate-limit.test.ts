import { describe, expect, it } from "vitest";
import { clientIp, rateLimit, resetRateLimit } from "@/lib/rate-limit";

function uniqueKey(label: string) {
  return `${label}:${Math.random().toString(36).slice(2)}`;
}

describe("rateLimit", () => {
  it("allows requests up to the limit", () => {
    const key = uniqueKey("allow");
    const results = Array.from({ length: 5 }, () => rateLimit(key, 5, 60_000));
    expect(results.every((result) => result.ok)).toBe(true);
    expect(results[0].remaining).toBe(4);
    expect(results[4].remaining).toBe(0);
  });

  it("blocks requests over the limit and reports a retry window", () => {
    const key = uniqueKey("block");
    for (let attempt = 0; attempt < 3; attempt += 1) {
      rateLimit(key, 3, 60_000);
    }
    const blocked = rateLimit(key, 3, 60_000);
    expect(blocked.ok).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("tracks each key independently", () => {
    const a = uniqueKey("a");
    const b = uniqueKey("b");
    for (let attempt = 0; attempt < 2; attempt += 1) rateLimit(a, 2, 60_000);
    expect(rateLimit(a, 2, 60_000).ok).toBe(false);
    expect(rateLimit(b, 2, 60_000).ok).toBe(true);
  });

  it("resets after the window expires", async () => {
    const key = uniqueKey("reset");
    expect(rateLimit(key, 1, 25).ok).toBe(true);
    expect(rateLimit(key, 1, 25).ok).toBe(false);
    await new Promise((resolve) => setTimeout(resolve, 40));
    expect(rateLimit(key, 1, 25).ok).toBe(true);
  });
});

describe("resetRateLimit", () => {
  it("clears the counter for a key", () => {
    const key = uniqueKey("clear");
    expect(rateLimit(key, 1, 60_000).ok).toBe(true);
    expect(rateLimit(key, 1, 60_000).ok).toBe(false);
    resetRateLimit(key);
    expect(rateLimit(key, 1, 60_000).ok).toBe(true);
  });

  it("leaves other keys alone", () => {
    const a = uniqueKey("keep-a");
    const b = uniqueKey("keep-b");
    rateLimit(a, 1, 60_000);
    rateLimit(b, 1, 60_000);
    resetRateLimit(a);
    expect(rateLimit(a, 1, 60_000).ok).toBe(true);
    expect(rateLimit(b, 1, 60_000).ok).toBe(false);
  });
});

describe("clientIp", () => {
  it("uses the address the closest proxy saw", () => {
    const request = new Request("http://localhost", {
      headers: { "x-forwarded-for": "203.0.113.7, 10.0.0.1" },
    });
    expect(clientIp(request)).toBe("10.0.0.1");
  });

  it("ignores an address the client made up", () => {
    const request = new Request("http://localhost", {
      headers: { "x-forwarded-for": "203.0.113.7" },
    });
    expect(clientIp(request)).toBe("203.0.113.7");

    // A proxy that appends the real address makes the fake one irrelevant.
    const behindProxy = new Request("http://localhost", {
      headers: { "x-forwarded-for": "203.0.113.7, 198.51.100.9" },
    });
    expect(clientIp(behindProxy)).toBe("198.51.100.9");
  });

  it("prefers the header Vercel sets", () => {
    const request = new Request("http://localhost", {
      headers: {
        "x-forwarded-for": "203.0.113.7",
        "x-vercel-forwarded-for": "198.51.100.4",
      },
    });
    expect(clientIp(request)).toBe("198.51.100.4");
  });

  it("falls back to x-real-ip and then unknown", () => {
    expect(
      clientIp(
        new Request("http://localhost", {
          headers: { "x-real-ip": "198.51.100.4" },
        }),
      ),
    ).toBe("198.51.100.4");
    expect(clientIp(new Request("http://localhost"))).toBe("unknown");
  });
});
