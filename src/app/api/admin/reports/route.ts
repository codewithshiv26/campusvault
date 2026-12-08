import { z } from "zod";
import { apiStaff, handleError, ok, readJson } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

const reportActionSchema = z.object({
  id: z.string().min(1).max(50),
  status: z.enum(["RESOLVED", "DISMISSED"]),
});

export async function GET() {
  try {
    await apiStaff();
    const reports = await prisma.report.findMany({
      where: { status: "OPEN" },
      orderBy: { createdAt: "asc" },
      take: 50,
      include: {
        reporter: { select: { name: true, email: true } },
        resource: {
          select: {
            id: true,
            title: true,
            status: true,
            subject: { select: { name: true, code: true } },
          },
        },
      },
    });
    return ok({ reports });
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const staff = await apiStaff();
    const input = await readJson(request, reportActionSchema);

    const existing = await prisma.report.findUnique({
      where: { id: input.id },
      select: { id: true },
    });
    if (!existing) {
      throw new AppError("Report not found.", 404, "NOT_FOUND");
    }

    const report = await prisma.report.update({
      where: { id: input.id },
      data: {
        status: input.status,
        resolvedById: staff.user.id,
        resolvedAt: new Date(),
      },
      select: { id: true, status: true },
    });

    return ok({ report });
  } catch (error) {
    return handleError(error);
  }
}
