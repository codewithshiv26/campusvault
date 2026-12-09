import { afterEach, describe, expect, it } from "vitest";
import { DEFAULT_MAX_UPLOAD_MB, maxUploadMb } from "@/lib/constants";

const original = process.env.MAX_UPLOAD_MB;

afterEach(() => {
  if (original === undefined) {
    delete process.env.MAX_UPLOAD_MB;
  } else {
    process.env.MAX_UPLOAD_MB = original;
  }
});

describe("maxUploadMb", () => {
  it("uses the default when nothing is configured", () => {
    delete process.env.MAX_UPLOAD_MB;
    expect(maxUploadMb()).toBe(DEFAULT_MAX_UPLOAD_MB);
  });

  it("uses the configured value", () => {
    process.env.MAX_UPLOAD_MB = "40";
    expect(maxUploadMb()).toBe(40);
  });

  it("falls back to the default for values that are not a usable size", () => {
    for (const value of ["abc", "0", "-5", "NaN", "Infinity", ""]) {
      process.env.MAX_UPLOAD_MB = value;
      expect(maxUploadMb()).toBe(DEFAULT_MAX_UPLOAD_MB);
    }
  });

  it("never allows more than 100 MB", () => {
    process.env.MAX_UPLOAD_MB = "500";
    expect(maxUploadMb()).toBe(100);
  });
});
