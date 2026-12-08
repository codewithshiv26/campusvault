import { AppError } from "@/lib/errors";
import { apiUser, handleError, ok } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { isStaff } from "@/lib/auth";
import { downloadUrl } from "@/lib/storage";
import { hashIp } from "@/lib/session";
import { clientIp, rateLimit, rateLimitKey } from "@/lib/rate-limit";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Context) {
  try {
    const session = await apiUser();
    const { id } = await params;

    const limit = rateLimit(
      rateLimitKey(request, "download"),
      120,
      60 * 60 * 1000,
    );
    if (!limit.ok) {
      throw new AppError(
        "You are downloading too fast. Please slow down.",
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
        fileUrl: true,
        fileName: true,
      },
    });
    if (!resource) {
      throw new AppError("Resource not found.", 404, "NOT_FOUND");
    }
    const allowed =
      resource.status === "APPROVED" ||
      resource.uploaderId === session.user.id ||
      isStaff(session.user.role);
    if (!allowed) {
      throw new AppError("This resource is not available yet.", 403, "NOT_APPROVED");
    }

    await prisma.$transaction([
      prisma.download.create({
        data: {
          resourceId: resource.id,
          userId: session.user.id,
          ipHash: hashIp(clientIp(request)),
        },
      }),
      prisma.resource.update({
        where: { id: resource.id },
        data: { downloads: { increment: 1 } },
      }),
    ]);

    return ok({
      url: downloadUrl(resource.fileUrl, resource.fileName),
      fileName: resource.fileName,
    });
  } catch (error) {
    return handleError(error);
  }
}
