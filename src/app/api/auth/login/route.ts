import { prisma } from "@/lib/prisma";
import { DUMMY_PASSWORD_HASH, verifyPassword } from "@/lib/password";
import { createSession, requestMeta } from "@/lib/session";
import { loginSchema } from "@/lib/validation";
import { AppError } from "@/lib/errors";
import { handleError, ok, readJson } from "@/lib/api";
import { rateLimit, rateLimitKey } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    const limit = rateLimit(rateLimitKey(request, "login"), 12, 10 * 60 * 1000);
    if (!limit.ok) {
      throw new AppError(
        "Too many login attempts. Please wait a few minutes.",
        429,
        "RATE_LIMITED",
      );
    }

    const input = await readJson(request, loginSchema);

    const user = await prisma.user.findUnique({
      where: { email: input.email },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        avatarUrl: true,
        passwordHash: true,
        emailVerified: true,
      },
    });

    // Always run bcrypt, even for unknown emails, so response time does not
    // reveal whether an account exists.
    const passwordOk = await verifyPassword(
      input.password,
      user?.passwordHash ?? DUMMY_PASSWORD_HASH,
    );
    if (!user || !passwordOk) {
      throw new AppError("Invalid email or password.", 401, "INVALID_CREDENTIALS");
    }

    // Email ownership is always required. Development auto-verifies accounts,
    // so this only affects accounts that were created with SMTP enabled.
    if (!user.emailVerified) {
      throw new AppError(
        "Please verify your email before signing in. Check your inbox for the link.",
        403,
        "EMAIL_NOT_VERIFIED",
      );
    }

    const meta = await requestMeta();
    await createSession({ id: user.id, role: user.role }, meta);

    return ok({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatarUrl: user.avatarUrl,
      },
    });
  } catch (error) {
    return handleError(error);
  }
}
