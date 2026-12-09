import { apiUser, handleError, ok } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { isStaff } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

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
        _count: { select: { bookmarks: true } },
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

    const key = { resourceId: id, userId: session.user.id };
    const existing = await prisma.bookmark.findUnique({
      where: { resourceId_userId: key },
      select: { id: true },
    });

    if (existing) {
      await prisma.bookmark.delete({ where: { id: existing.id } });
      return ok({
        bookmarked: false,
        count: Math.max(0, resource._count.bookmarks - 1),
      });
    }

    await prisma.bookmark.create({ data: key });
    return ok({ bookmarked: true, count: resource._count.bookmarks + 1 });
  } catch (error) {
    return handleError(error);
  }
}
