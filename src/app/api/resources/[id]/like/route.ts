import { apiUser, handleError, ok } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { rateLimit, rateLimitKey } from "@/lib/rate-limit";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Context) {
  try {
    const session = await apiUser();
    const { id } = await params;

    const limit = rateLimit(rateLimitKey(request, "like"), 120, 60 * 60 * 1000);
    if (!limit.ok) {
      throw new AppError("Slow down a little.", 429, "RATE_LIMITED");
    }

    const resource = await prisma.resource.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
        _count: { select: { likes: true } },
      },
    });
    if (!resource) {
      throw new AppError("Resource not found.", 404, "NOT_FOUND");
    }
    if (resource.status !== "APPROVED") {
      throw new AppError(
        "You can only like approved resources.",
        403,
        "NOT_APPROVED",
      );
    }

    const key = { resourceId: id, userId: session.user.id };
    const existing = await prisma.like.findUnique({
      where: { resourceId_userId: key },
      select: { id: true },
    });

    if (existing) {
      await prisma.like.delete({ where: { id: existing.id } });
      return ok({
        liked: false,
        count: Math.max(0, resource._count.likes - 1),
      });
    }

    await prisma.like.create({ data: key });
    return ok({ liked: true, count: resource._count.likes + 1 });
  } catch (error) {
    return handleError(error);
  }
}
