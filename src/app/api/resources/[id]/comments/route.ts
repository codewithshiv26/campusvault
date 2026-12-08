import { AppError } from "@/lib/errors";
import { apiUser, handleError, ok, readJson } from "@/lib/api";
import { getSession, type SessionUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { isStaff } from "@/lib/auth";
import { commentSchema, sanitizeText } from "@/lib/validation";
import { rateLimit, rateLimitKey } from "@/lib/rate-limit";

type Context = { params: Promise<{ id: string }> };

async function visibleResource(id: string, viewer: SessionUser | null) {
  const resource = await prisma.resource.findUnique({
    where: { id },
    select: { id: true, status: true, uploaderId: true },
  });
  if (!resource) return null;
  if (
    resource.status !== "APPROVED" &&
    !(viewer && (isStaff(viewer.role) || viewer.id === resource.uploaderId))
  ) {
    return null;
  }
  return resource;
}

export async function GET(request: Request, { params }: Context) {
  try {
    const { id } = await params;
    const session = await getSession();
    const resource = await visibleResource(id, session?.user ?? null);
    if (!resource) {
      throw new AppError("Resource not found.", 404, "NOT_FOUND");
    }

    const comments = await prisma.comment.findMany({
      where: { resourceId: id, deletedAt: null },
      orderBy: { createdAt: "asc" },
      take: 100,
      include: {
        user: { select: { id: true, name: true, avatarUrl: true, role: true } },
      },
    });
    return ok({ comments });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request, { params }: Context) {
  try {
    const session = await apiUser();
    const { id } = await params;

    const limit = rateLimit(
      rateLimitKey(request, "comment"),
      15,
      60 * 60 * 1000,
    );
    if (!limit.ok) {
      throw new AppError("Too many comments. Take a short break.", 429, "RATE_LIMITED");
    }

    const resource = await visibleResource(id, session.user);
    if (!resource) {
      throw new AppError("Resource not found.", 404, "NOT_FOUND");
    }

    const input = await readJson(request, commentSchema);
    const body = sanitizeText(input.body, 1000);
    if (!body) {
      throw new AppError("Comment cannot be empty.", 400, "EMPTY_COMMENT");
    }

    const comment = await prisma.comment.create({
      data: { resourceId: id, userId: session.user.id, body },
      include: {
        user: { select: { id: true, name: true, avatarUrl: true, role: true } },
      },
    });
    return ok({ comment }, 201);
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(request: Request, { params }: Context) {
  try {
    const session = await apiUser();
    const { id } = await params;

    let commentId: unknown;
    try {
      const json = (await request.json()) as { commentId?: unknown };
      commentId = json?.commentId;
    } catch {
      throw new AppError("Invalid request body.", 400, "INVALID_BODY");
    }
    if (typeof commentId !== "string" || !commentId) {
      throw new AppError("A comment id is required.", 400, "MISSING_ID");
    }

    const comment = await prisma.comment.findUnique({
      where: { id: commentId },
      include: { resource: { select: { uploaderId: true } } },
    });
    if (!comment || comment.resourceId !== id || comment.deletedAt) {
      throw new AppError("Comment not found.", 404, "NOT_FOUND");
    }

    const allowed =
      comment.userId === session.user.id ||
      comment.resource.uploaderId === session.user.id ||
      isStaff(session.user.role);
    if (!allowed) {
      throw new AppError("You cannot delete this comment.", 403, "FORBIDDEN");
    }

    await prisma.comment.update({
      where: { id: comment.id },
      data: { deletedAt: new Date() },
    });
    return ok({ success: true });
  } catch (error) {
    return handleError(error);
  }
}
