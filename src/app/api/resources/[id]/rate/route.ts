import { AppError } from "@/lib/errors";
import { apiUser, handleError, ok, readJson } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { ratingSchema } from "@/lib/validation";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Context) {
  try {
    const session = await apiUser();
    const { id } = await params;
    const input = await readJson(request, ratingSchema);

    const resource = await prisma.resource.findUnique({
      where: { id },
      select: { id: true, status: true },
    });
    if (!resource || resource.status !== "APPROVED") {
      throw new AppError("Resource not found.", 404, "NOT_FOUND");
    }

    await prisma.rating.upsert({
      where: { resourceId_userId: { resourceId: id, userId: session.user.id } },
      update: { value: input.value },
      create: { resourceId: id, userId: session.user.id, value: input.value },
    });

    const aggregate = await prisma.rating.aggregate({
      where: { resourceId: id },
      _avg: { value: true },
      _count: { _all: true },
    });

    const updated = await prisma.resource.update({
      where: { id },
      data: {
        ratingAvg: aggregate._avg.value ?? 0,
        ratingCount: aggregate._count._all,
      },
      select: { ratingAvg: true, ratingCount: true },
    });

    return ok({
      ratingAvg: updated.ratingAvg,
      ratingCount: updated.ratingCount,
      userValue: input.value,
    });
  } catch (error) {
    return handleError(error);
  }
}
