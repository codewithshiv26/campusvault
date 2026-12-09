import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { consumeToken } from "@/lib/tokens";
import { resetPasswordSchema } from "@/lib/validation";
import { AppError } from "@/lib/errors";
import { handleError, ok, readJson } from "@/lib/api";
import { rateLimit, rateLimitKey } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    const limit = rateLimit(
      rateLimitKey(request, "reset-password"),
      10,
      15 * 60 * 1000,
    );
    if (!limit.ok) {
      throw new AppError("Too many attempts. Try again later.", 429, "RATE_LIMITED");
    }

    const input = await readJson(request, resetPasswordSchema);
    const record = await consumeToken("reset", null, input.token);
    if (!record?.userId) {
      throw new AppError(
        "This reset link is invalid or has expired. Request a new one.",
        400,
        "INVALID_TOKEN",
      );
    }

    const passwordHash = await hashPassword(input.password);
    await prisma.$transaction([
      prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash },
      }),
      // Revoke every existing session after a password reset.
      prisma.session.deleteMany({ where: { userId: record.userId } }),
    ]);

    return ok({ success: true });
  } catch (error) {
    return handleError(error);
  }
}
