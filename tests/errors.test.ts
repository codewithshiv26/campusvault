import { describe, expect, it } from "vitest";
import { AppError, assert } from "@/lib/errors";

describe("AppError", () => {
  it("keeps the message, status and code", () => {
    const error = new AppError("Nope.", 409, "CONFLICT");
    expect(error.message).toBe("Nope.");
    expect(error.status).toBe(409);
    expect(error.code).toBe("CONFLICT");
    expect(error.name).toBe("AppError");
    expect(error.details).toBeUndefined();
  });

  it("carries optional structured details", () => {
    const error = new AppError("Duplicate.", 409, "DUPLICATE_FILE", {
      duplicateOf: { id: "abc" },
    });
    expect(error.details).toEqual({ duplicateOf: { id: "abc" } });
  });
});

describe("assert", () => {
  it("does nothing when the condition holds", () => {
    expect(() => assert(true, "Should not throw")).not.toThrow();
  });

  it("throws an AppError when the condition fails", () => {
    try {
      assert(false, "Bad input.", 422, "VALIDATION");
      throw new Error("assert should have thrown");
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).message).toBe("Bad input.");
      expect((error as AppError).status).toBe(422);
      expect((error as AppError).code).toBe("VALIDATION");
    }
  });
});
