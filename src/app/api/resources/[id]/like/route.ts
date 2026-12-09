import { apiUser, handleError, ok } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { rateLimit, rateLimitKey } from "@/lib/rate-limit";
import { toggleLike } from "@/lib/toggle";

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

    const { active, count } = await toggleLike(id, session.user.id);
    return ok({ liked: active, count });
  } catch (error) {
    return handleError(error);
  }
}
