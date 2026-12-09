import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";

/**
 * The part of a Prisma delegate that the toggle needs.
 *
 * `Like` and `Bookmark` share the same shape: a unique pair of a resource
 * and a user.
 */
type ToggleDelegate = {
  deleteMany(args: {
    where: { resourceId: string; userId: string };
  }): Promise<{ count: number }>;
  create(args: {
    data: { resourceId: string; userId: string };
  }): Promise<unknown>;
  count(args: { where: { resourceId: string } }): Promise<number>;
};

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002"
  );
}

/**
 * Toggle a like or a bookmark for one user on one resource.
 *
 * Reading the row first and then writing it is not safe: two clicks that
 * arrive at the same time both see "not there" and both try to insert it,
 * which fails with a unique constraint error. Removing a row that a
 * concurrent request has already removed fails in the same way.
 *
 * The delete therefore reports how many rows it actually removed and an
 * insert that loses the race is not an error - the row exists, which is
 * exactly what the caller wanted. The count is read after the write so the
 * number that is sent back matches the database.
 */
export async function toggleRow(
  delegate: ToggleDelegate,
  resourceId: string,
  userId: string,
): Promise<{ active: boolean; count: number }> {
  const removed = await delegate.deleteMany({
    where: { resourceId, userId },
  });

  if (removed.count > 0) {
    const count = await delegate.count({ where: { resourceId } });
    return { active: false, count };
  }

  try {
    await delegate.create({ data: { resourceId, userId } });
  } catch (error) {
    // Somebody else created the same row in the meantime.
    if (!isUniqueViolation(error)) throw error;
  }

  const count = await delegate.count({ where: { resourceId } });
  return { active: true, count };
}

export function toggleLike(resourceId: string, userId: string) {
  return toggleRow(prisma.like as unknown as ToggleDelegate, resourceId, userId);
}

export function toggleBookmark(resourceId: string, userId: string) {
  return toggleRow(
    prisma.bookmark as unknown as ToggleDelegate,
    resourceId,
    userId,
  );
}
