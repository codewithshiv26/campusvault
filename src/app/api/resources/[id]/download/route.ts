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

    // A specific historical version can be downloaded through the same
    // endpoint so every download is authorized and counted.
    let versionId: string | undefined;
    try {
      const body = (await request.json()) as { versionId?: unknown };
      if (typeof body?.versionId === "string" && body.versionId) {
        versionId = body.versionId;
      }
    } catch {
      // No or invalid body: download the current file.
    }

    let fileUrl = resource.fileUrl;
    let fileName = resource.fileName;
    if (versionId) {
      const version = await prisma.resourceVersion.findUnique({
        where: { id: versionId },
        select: { resourceId: true, fileUrl: true, fileName: true },
      });
      if (!version || version.resourceId !== resource.id) {
        throw new AppError("Version not found.", 404, "NOT_FOUND");
      }
      fileUrl = version.fileUrl;
      fileName = version.fileName;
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
      url: downloadUrl(fileUrl, fileName),
      fileName,
    });
  } catch (error) {
    return handleError(error);
  }
}
