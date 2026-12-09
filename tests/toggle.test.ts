import { Prisma } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));

import { toggleRow } from "@/lib/toggle";

type FakeDelegate = {
  deleteMany: (args: unknown) => Promise<{ count: number }>;
  create: (args: unknown) => Promise<unknown>;
  count: (args: unknown) => Promise<number>;
};

function fakeDelegate(options: {
  removed?: number;
  count?: number;
  createError?: Error;
}): FakeDelegate & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    async deleteMany() {
      calls.push("deleteMany");
      return { count: options.removed ?? 0 };
    },
    async create() {
      calls.push("create");
      if (options.createError) throw options.createError;
      return {};
    },
    async count() {
      calls.push("count");
      return options.count ?? 0;
    },
  };
}

function uniqueViolation() {
  return new Prisma.PrismaClientKnownRequestError("Unique constraint", {
    code: "P2002",
    clientVersion: "6.0.0",
  });
}

describe("toggleRow", () => {
  it("removes an existing row and reports the remaining count", async () => {
    const delegate = fakeDelegate({ removed: 1, count: 4 });
    const result = await toggleRow(delegate, "resource-1", "user-1");
    expect(result).toEqual({ active: false, count: 4 });
    expect(delegate.calls).toEqual(["deleteMany", "count"]);
  });

  it("creates the row when it does not exist yet", async () => {
    const delegate = fakeDelegate({ removed: 0, count: 3 });
    const result = await toggleRow(delegate, "resource-1", "user-1");
    expect(result).toEqual({ active: true, count: 3 });
    expect(delegate.calls).toEqual(["deleteMany", "create", "count"]);
  });

  it("treats a unique violation from a concurrent insert as success", async () => {
    const delegate = fakeDelegate({
      removed: 0,
      count: 2,
      createError: uniqueViolation(),
    });
    const result = await toggleRow(delegate, "resource-1", "user-1");
    expect(result).toEqual({ active: true, count: 2 });
  });

  it("lets other insert errors bubble up", async () => {
    const delegate = fakeDelegate({
      removed: 0,
      createError: new Error("database is gone"),
    });
    await expect(
      toggleRow(delegate, "resource-1", "user-1"),
    ).rejects.toThrow("database is gone");
  });

  it("counts the rows after the write, not before", async () => {
    const delegate = fakeDelegate({ removed: 0, count: 7 });
    await toggleRow(delegate, "resource-1", "user-1");
    expect(delegate.calls.indexOf("count")).toBeGreaterThan(
      delegate.calls.indexOf("create"),
    );
  });
});
