import { z } from "zod";
import { apiStaff, handleError, ok, readJson } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { deleteResourceRecord } from "@/lib/resource-service";

const statusSchema = z.object({
  id: z.string().min(1).max(50),
  status: z.enum(["APPROVED", "REJECTED", "PENDING"]),
});

export async function GET() {
  try {
    await apiStaff();
    const pending = await prisma.resource.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "asc" },
      take: 50,
      include: {
        uploader: { select: { name: true, email: true } },
        subject: { select: { name: true, code: true } },
        branch: { select: { code: true } },
        semester: { select: { number: true } },
        college: { select: { name: true } },
      },
    });
    return ok({ pending });
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const staff = await apiStaff();
    const input = await readJson(request, statusSchema);

    const existing = await prisma.resource.findUnique({
      where: { id: input.id },
      select: { id: true },
    });
    if (!existing) {
      throw new AppError("Resource not found.", 404, "NOT_FOUND");
    }

    const updated = await prisma.resource.update({
      where: { id: input.id },
      data: { status: input.status },
      select: { id: true, status: true },
    });

    if (input.status !== "PENDING") {
      await prisma.report.updateMany({
        where: { resourceId: input.id, status: "OPEN" },
        data: {
          status: input.status === "APPROVED" ? "RESOLVED" : "DISMISSED",
          resolvedById: staff.user.id,
          resolvedAt: new Date(),
        },
      });
    }

    return ok({ resource: updated });
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    await apiStaff();
    const id = new URL(request.url).searchParams.get("id");
    if (!id) {
      throw new AppError("A resource id is required.", 400, "MISSING_ID");
    }
    await deleteResourceRecord(id);
    return ok({ success: true });
  } catch (error) {
    return handleError(error);
  }
}
