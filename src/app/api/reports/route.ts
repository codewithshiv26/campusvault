import { apiUser, fail, handleError, ok, readJson } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { isStaff } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { reportSchema, sanitizeText } from "@/lib/validation";
import { rateLimit, rateLimitKey } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    const session = await apiUser();
    const limit = rateLimit(rateLimitKey(request, "report"), 6, 60 * 60 * 1000);
    if (!limit.ok) {
      throw new AppError("Too many reports. Please try later.", 429, "RATE_LIMITED");
    }

    const input = await readJson(request, reportSchema);
    const resourceId = new URL(request.url).searchParams.get("resourceId");
    if (!resourceId) {
      throw new AppError("A resource id is required.", 400, "MISSING_RESOURCE");
    }

    const resource = await prisma.resource.findUnique({
      where: { id: resourceId },
      select: { id: true, status: true, uploaderId: true },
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

    const existing = await prisma.report.findFirst({
      where: {
        resourceId,
        reporterId: session.user.id,
        status: "OPEN",
      },
      select: { id: true },
    });
    if (existing) {
      return fail(
        "You have already reported this resource. Our team is reviewing it.",
        409,
        "ALREADY_REPORTED",
      );
    }

    await prisma.report.create({
      data: {
        resourceId,
        reporterId: session.user.id,
        reason: input.reason,
        details: input.details ? sanitizeText(input.details, 1000) : null,
      },
    });

    return ok({ success: true }, 201);
  } catch (error) {
    return handleError(error);
  }
}
