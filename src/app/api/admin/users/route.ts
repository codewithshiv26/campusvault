import { z } from "zod";
import { Prisma } from "@prisma/client";
import { apiAdmin, handleError, ok, readJson } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

const roleSchema = z.object({
  id: z.string().min(1).max(50),
  role: z.enum(["STUDENT", "MODERATOR", "ADMIN"]),
});

export async function GET() {
  try {
    await apiAdmin();
    const users = await prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        emailVerified: true,
        createdAt: true,
        _count: { select: { uploadedResources: true } },
      },
    });
    return ok({ users });
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const admin = await apiAdmin();
    const input = await readJson(request, roleSchema);

    if (input.id === admin.user.id && input.role !== "ADMIN") {
      throw new AppError(
        "You cannot remove your own admin role.",
        400,
        "SELF_DEMOTE",
      );
    }

    // Never leave the platform without an administrator.
    //
    // The check and the update have to happen in one serializable
    // transaction: two admins who demote each other at the same time would
    // both see "there is another admin" and together remove the last one.
    try {
      const user = await prisma.$transaction(
        async (tx) => {
          const current = await tx.user.findUnique({
            where: { id: input.id },
            select: { role: true },
          });
          if (!current) {
            throw new AppError("User not found.", 404, "NOT_FOUND");
          }
          if (current.role === "ADMIN" && input.role !== "ADMIN") {
            const admins = await tx.user.count({ where: { role: "ADMIN" } });
            if (admins <= 1) {
              throw new AppError(
                "This is the only admin account. Promote another admin first.",
                409,
                "LAST_ADMIN",
              );
            }
          }
          return tx.user.update({
            where: { id: input.id },
            data: { role: input.role },
            select: { id: true, name: true, role: true },
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
      return ok({ user });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2034"
      ) {
        throw new AppError(
          "Another admin changed a role at the same time. Please try again.",
          409,
          "ROLE_CONFLICT",
        );
      }
      throw error;
    }
  } catch (error) {
    return handleError(error);
  }
}
