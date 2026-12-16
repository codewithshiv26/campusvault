import { apiUser, handleError, ok } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { isStaff } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { toggleBookmark } from "@/lib/toggle";
import { rateLimit, rateLimitKey } from "@/lib/rate-limit";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Context) {
  try {
    const session = await apiUser();
    const { id } = await params;

    const limit = rateLimit(
      rateLimitKey(request, "bookmark"),
      120,
      60 * 60 * 1000,
    );
    if (!limit.ok) {
      throw new AppError(
        "You are saving too quickly. Please slow down.",
        429,
        "RATE_LIMITED",
      );
    }

    const resource = await prisma.resource.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
        uploaderId: true,
      },
    });
    if (!resource) {
      throw new AppError("Resource not found.", 404, "NOT_FOUND");
    }
    const visible =
      resource.status === "APPROVED" ||
      resource.uploaderId === session.user.id ||
      isStaff(session.user.role);
    if (!visible) {
      throw new AppError("Resource not found.", 404, "NOT_FOUND");
    }

    const { active, count } = await toggleBookmark(id, session.user.id);
    return ok({ bookmarked: active, count });
  } catch (error) {
    return handleError(error);
  }
}
