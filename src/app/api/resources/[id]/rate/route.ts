import { AppError } from "@/lib/errors";
import { apiUser, handleError, ok, readJson } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { ratingSchema } from "@/lib/validation";
import { rateLimit, rateLimitKey } from "@/lib/rate-limit";

type Context = { params: Promise<{ id: string }> };

/**
 * Store the rating and refresh the average of the resource.
 *
 * The average and the number of ratings are kept on the resource so that
 * the browse page can sort by them. They are calculated from the ratings,
 * so writing a rating and reading the ratings back have to happen together:
 * two people who rate at the same time would otherwise both count only
 * their own rating and the resource would keep a wrong average.
 *
 * The row of the resource is locked for the transaction. Every rating of
 * this resource has to take that lock first, so the ratings of the other
 * transactions are already committed when the average is calculated - and
 * no other rating can slip in before this transaction ends.
 */
async function saveRating(resourceId: string, userId: string, value: number) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Resource" WHERE id = ${resourceId} FOR UPDATE`;

    await tx.rating.upsert({
      where: { resourceId_userId: { resourceId, userId } },
      update: { value },
      create: { resourceId, userId, value },
    });

    const aggregate = await tx.rating.aggregate({
      where: { resourceId },
      _avg: { value: true },
      _count: { _all: true },
    });

    return tx.resource.update({
      where: { id: resourceId },
      data: {
        ratingAvg: aggregate._avg.value ?? 0,
        ratingCount: aggregate._count._all,
      },
      select: { ratingAvg: true, ratingCount: true },
    });
  });
}

export async function POST(request: Request, { params }: Context) {
  try {
    const session = await apiUser();
    const { id } = await params;

    // Ratings are stored one per user, but the endpoint can be hammered to
    // keep the aggregate moving. Cap the write rate like the other actions.
    const limit = rateLimit(rateLimitKey(request, "rate"), 60, 60 * 60 * 1000);
    if (!limit.ok) {
      throw new AppError(
        "You are rating too quickly. Please slow down.",
        429,
        "RATE_LIMITED",
      );
    }

    const input = await readJson(request, ratingSchema);

    const resource = await prisma.resource.findUnique({
      where: { id },
      select: { id: true, status: true },
    });
    if (!resource || resource.status !== "APPROVED") {
      throw new AppError("Resource not found.", 404, "NOT_FOUND");
    }

    const updated = await saveRating(id, session.user.id, input.value);

    return ok({
      ratingAvg: updated.ratingAvg,
      ratingCount: updated.ratingCount,
      userValue: input.value,
    });
  } catch (error) {
    return handleError(error);
  }
}
