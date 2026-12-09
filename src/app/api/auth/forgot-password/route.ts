import { prisma } from "@/lib/prisma";
import { createToken, resetIdentifier } from "@/lib/tokens";
import { sendPasswordResetEmail } from "@/lib/mail";
import { forgotPasswordSchema } from "@/lib/validation";
import { handleError, ok, readJson } from "@/lib/api";
import { rateLimit, rateLimitKey } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    const limit = rateLimit(
      rateLimitKey(request, "forgot-password"),
      5,
      15 * 60 * 1000,
    );
    if (!limit.ok) {
      return ok({
        message: "If an account exists, a reset link has been sent.",
      });
    }

    const input = await readJson(request, forgotPasswordSchema);

    // A per-address limit stops an attacker rotating IPs to mail-bomb someone.
    const emailLimit = rateLimit(
      `forgot-password:${input.email}`,
      3,
      15 * 60 * 1000,
    );
    if (!emailLimit.ok) {
      return ok({
        message: "If an account exists, a reset link has been sent.",
      });
    }

    const user = await prisma.user.findUnique({
      where: { email: input.email },
      select: { id: true, email: true },
    });

    if (user) {
      const token = await createToken(resetIdentifier(user.email), user.id, 60);
      await sendPasswordResetEmail(user.email, token);
    }

    // Always the same response to avoid leaking which emails are registered.
    return ok({
      message: "If an account exists, a reset link has been sent.",
    });
  } catch (error) {
    return handleError(error);
  }
}
