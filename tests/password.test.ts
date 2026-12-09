import { describe, expect, it } from "vitest";
import {
  DUMMY_PASSWORD_HASH,
  hashPassword,
  verifyPassword,
} from "@/lib/password";

describe("verifyPassword", () => {
  it("accepts the correct password", async () => {
    const hash = await hashPassword("correct horse battery staple");
    await expect(verifyPassword("correct horse battery staple", hash)).resolves.toBe(
      true,
    );
  });

  it("rejects a wrong password", async () => {
    const hash = await hashPassword("correct horse battery staple");
    await expect(verifyPassword("wrong password", hash)).resolves.toBe(false);
  });

  it("rejects malformed hashes instead of throwing", async () => {
    await expect(verifyPassword("anything", "not-a-bcrypt-hash")).resolves.toBe(
      false,
    );
  });
});

describe("DUMMY_PASSWORD_HASH", () => {
  it("never matches a supplied password", async () => {
    await expect(verifyPassword("", DUMMY_PASSWORD_HASH)).resolves.toBe(false);
    await expect(
      verifyPassword("dummy-password-for-timing", DUMMY_PASSWORD_HASH),
    ).resolves.toBe(false);
    await expect(
      verifyPassword("campusvault-dummy-placeholder", DUMMY_PASSWORD_HASH),
    ).resolves.toBe(false);
  });

  it("is a valid bcrypt hash with the production cost factor", () => {
    expect(DUMMY_PASSWORD_HASH).toMatch(/^\$2[aby]\$\d{2}\$/);
    expect(Number(DUMMY_PASSWORD_HASH.split("$")[2])).toBe(12);
  });
});
