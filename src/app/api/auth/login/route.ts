import { prisma } from "@/lib/prisma";
import { DUMMY_PASSWORD_HASH, verifyPassword } from "@/lib/password";
import { createSession, requestMeta } from "@/lib/session";
import { loginSchema } from "@/lib/validation";
import { AppError } from "@/lib/errors";
import { handleError, ok, readJson } from "@/lib/api";
import { rateLimit, rateLimitKey, resetRateLimit } from "@/lib/rate-limit";

/** Attempts allowed for one account, no matter which address they come from. */
const ACCOUNT_ATTEMPTS = 20;
const ACCOUNT_WINDOW_MS = 15 * 60 * 1000;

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

    // The per-address limit can be sidestepped by sending a different
    // `X-Forwarded-For` header, so every account also gets its own budget.
    // Without this, a password could be guessed without limit from a single
    // machine.
    const accountKey = `login-account:${input.email}`;
    const accountLimit = rateLimit(
      accountKey,
      ACCOUNT_ATTEMPTS,
      ACCOUNT_WINDOW_MS,
    );
    if (!accountLimit.ok) {
      throw new AppError(
        "Too many login attempts for this account. Please try again later.",
        429,
        "RATE_LIMITED",
      );
    }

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

    // The account was used correctly, so its budget starts fresh.
    resetRateLimit(accountKey);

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
