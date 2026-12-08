import { apiUser, handleError, ok, readJson } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { profileUpdateSchema } from "@/lib/validation";

export async function PATCH(request: Request) {
  try {
    const session = await apiUser();
    const input = await readJson(request, profileUpdateSchema);

    if (input.branchId) {
      const branch = await prisma.branch.findUnique({
        where: { id: input.branchId },
        select: { id: true, collegeId: true },
      });
      if (!branch) {
        throw new AppError("Select a valid branch.", 400, "INVALID_BRANCH");
      }
      if (input.collegeId && branch.collegeId !== input.collegeId) {
        throw new AppError(
          "That branch does not belong to the selected college.",
          400,
          "TAXONOMY_MISMATCH",
        );
      }
    }

    if (input.collegeId) {
      const college = await prisma.college.findUnique({
        where: { id: input.collegeId },
        select: { id: true },
      });
      if (!college) {
        throw new AppError("Select a valid college.", 400, "INVALID_COLLEGE");
      }
    }

    if (input.semesterId) {
      const semester = await prisma.semester.findUnique({
        where: { id: input.semesterId },
        select: { id: true },
      });
      if (!semester) {
        throw new AppError("Select a valid semester.", 400, "INVALID_SEMESTER");
      }
    }

    const user = await prisma.user.update({
      where: { id: session.user.id },
      data: {
        name: input.name,
        bio: input.bio ?? null,
        avatarUrl: input.avatarUrl ?? null,
        collegeId: input.collegeId ?? null,
        branchId: input.branchId ?? null,
        semesterId: input.semesterId ?? null,
      },
      select: {
        id: true,
        name: true,
        bio: true,
        avatarUrl: true,
        collegeId: true,
        branchId: true,
        semesterId: true,
      },
    });

    return ok({ user });
  } catch (error) {
    return handleError(error);
  }
}
