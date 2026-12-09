import { apiUser, handleError, ok } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { isStaff } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { toggleBookmark } from "@/lib/toggle";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Context) {
  try {
    const session = await apiUser();
    const { id } = await params;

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
