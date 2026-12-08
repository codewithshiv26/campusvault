import { describe, expect, it } from "vitest";
import {
  buildQuery,
  clamp,
  formatBytes,
  formatDate,
  humanize,
  initials,
  safeNextPath,
  slugify,
  timeAgo,
  truncate,
} from "@/lib/utils";

describe("formatBytes", () => {
  it("handles zero and invalid values", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(-5)).toBe("0 B");
    expect(formatBytes(Number.NaN)).toBe("0 B");
  });

  it("formats common sizes", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(1024)).toBe("1 KB");
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(formatBytes(25 * 1024 * 1024)).toBe("25 MB");
  });
});

describe("formatDate", () => {
  it("formats dates in UTC", () => {
    expect(formatDate("2024-01-05T23:30:00.000Z")).toBe("05 Jan 2024");
  });

  it("returns a dash for invalid dates", () => {
    expect(formatDate("not-a-date")).toBe("—");
  });
});

describe("timeAgo", () => {
  it("returns just now for recent timestamps", () => {
    expect(timeAgo(new Date())).toBe("just now");
  });

  it("returns relative values for older timestamps", () => {
    const fourDaysAgo = new Date(Date.now() - 4.5 * 24 * 60 * 60 * 1000);
    expect(timeAgo(fourDaysAgo)).toMatch(/4 days ago/);
  });
});

describe("initials", () => {
  it("takes the first two initials", () => {
    expect(initials("Aarav Sharma")).toBe("AS");
    expect(initials("  priya  ")).toBe("P");
    expect(initials("Karan Singh Mehta")).toBe("KS");
  });
});

describe("slugify", () => {
  it("creates URL-safe slugs", () => {
    expect(slugify("Previous Year Paper (2023)!")).toBe(
      "previous-year-paper-2023",
    );
    expect(slugify("  Café  Notes ")).toBe("cafe-notes");
  });

  it("limits length", () => {
    expect(slugify("a".repeat(100)).length).toBeLessThanOrEqual(60);
  });
});

describe("truncate", () => {
  it("leaves short values untouched", () => {
    expect(truncate("short", 10)).toBe("short");
  });

  it("adds an ellipsis when truncating", () => {
    expect(truncate("abcdefghij", 5)).toBe("abcde…");
  });
});

describe("humanize", () => {
  it("turns enum values into labels", () => {
    expect(humanize("IMPORTANT_NOTES")).toBe("Important Notes");
    expect(humanize("PYQ")).toBe("Pyq");
  });
});

describe("clamp", () => {
  it("clamps values to a range", () => {
    expect(clamp(5, 1, 10)).toBe(5);
    expect(clamp(-2, 1, 10)).toBe(1);
    expect(clamp(42, 1, 10)).toBe(10);
  });
});

describe("safeNextPath", () => {
  it("accepts same-origin paths", () => {
    expect(safeNextPath("/resources?page=2")).toBe("/resources?page=2");
  });

  it("rejects protocol-relative and absolute URLs", () => {
    expect(safeNextPath("https://evil.com")).toBe("/dashboard");
    expect(safeNextPath("//evil.com")).toBe("/dashboard");
    expect(safeNextPath("/\\evil.com")).toBe("/dashboard");
    expect(safeNextPath(null)).toBe("/dashboard");
  });

  it("uses a custom fallback", () => {
    expect(safeNextPath(undefined, "/resources")).toBe("/resources");
  });
});

describe("buildQuery", () => {
  it("skips empty values", () => {
    expect(
      buildQuery({ q: "dbms", page: 2, type: null, tag: undefined, year: "" }),
    ).toBe("?q=dbms&page=2");
  });

  it("returns an empty string when there is nothing to encode", () => {
    expect(buildQuery({})).toBe("");
  });
});
