import { prisma } from "@/lib/prisma";
import { hashPassword, verifyPassword } from "@/lib/password";
import { apiUser, handleError, ok, readJson } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { changePasswordSchema } from "@/lib/validation";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    const session = await apiUser();

    const limit = rateLimit(
      `change-password:${session.user.id}`,
      5,
      15 * 60 * 1000,
    );
    if (!limit.ok) {
      throw new AppError(
        "Too many attempts. Please try again in a few minutes.",
        429,
        "RATE_LIMITED",
      );
    }

    const input = await readJson(request, changePasswordSchema);

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { passwordHash: true },
    });
    if (!user) {
      throw new AppError("User not found.", 404, "NOT_FOUND");
    }

    const valid = await verifyPassword(input.currentPassword, user.passwordHash);
    if (!valid) {
      throw new AppError(
        "Your current password is incorrect.",
        400,
        "INVALID_PASSWORD",
      );
    }

    if (input.currentPassword === input.newPassword) {
      throw new AppError(
        "Choose a password different from your current one.",
        400,
        "SAME_PASSWORD",
      );
    }

    const passwordHash = await hashPassword(input.newPassword);
    await prisma.$transaction([
      prisma.user.update({
        where: { id: session.user.id },
        data: { passwordHash },
      }),
      // Sign out every other device, keeping the current session active.
      prisma.session.deleteMany({
        where: {
          userId: session.user.id,
          NOT: { id: session.sessionId },
        },
      }),
      // Outstanding verification/reset links must not survive a password change.
      prisma.verificationToken.deleteMany({
        where: { userId: session.user.id },
      }),
    ]);

    return ok({ success: true });
  } catch (error) {
    return handleError(error);
  }
}
