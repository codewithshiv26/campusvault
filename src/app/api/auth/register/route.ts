import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { createSession, requestMeta } from "@/lib/session";
import { createToken, verifyIdentifier } from "@/lib/tokens";
import { mailConfigured, sendVerificationEmail } from "@/lib/mail";
import { registerSchema } from "@/lib/validation";
import { AppError } from "@/lib/errors";
import { handleError, ok, readJson } from "@/lib/api";
import { rateLimit, rateLimitKey } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    const limit = rateLimit(rateLimitKey(request, "register"), 5, 10 * 60 * 1000);
    if (!limit.ok) {
      throw new AppError(
        "Too many sign-up attempts. Please try again later.",
        429,
        "RATE_LIMITED",
      );
    }

    const input = await readJson(request, registerSchema);

    const existing = await prisma.user.findUnique({
      where: { email: input.email },
      select: { id: true },
    });
    if (existing) {
      throw new AppError(
        "An account with this email already exists.",
        409,
        "EMAIL_IN_USE",
      );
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
    if (input.branchId) {
      const branch = await prisma.branch.findUnique({
        where: { id: input.branchId },
        select: { id: true, collegeId: true },
      });
      if (
        !branch ||
        (input.collegeId && branch.collegeId !== input.collegeId)
      ) {
        throw new AppError(
          "The selected branch does not belong to that college.",
          400,
          "INVALID_BRANCH",
        );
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

    // In local development without SMTP, auto-verify so the flow is testable.
    // In production we must never auto-verify: that would let anyone claim an
    // email address they do not own. Refuse sign-ups until mail is configured.
    const autoVerify =
      !mailConfigured() && process.env.NODE_ENV !== "production";
    if (!mailConfigured() && process.env.NODE_ENV === "production") {
      throw new AppError(
        "Sign-ups are temporarily unavailable because email delivery is not configured. Please contact the site administrator.",
        503,
        "MAIL_NOT_CONFIGURED",
      );
    }
    const passwordHash = await hashPassword(input.password);

    const user = await prisma.user.create({
      data: {
        name: input.name,
        email: input.email,
        passwordHash,
        collegeId: input.collegeId ?? null,
        branchId: input.branchId ?? null,
        semesterId: input.semesterId ?? null,
        emailVerified: autoVerify ? new Date() : null,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        avatarUrl: true,
      },
    });

    const token = autoVerify
      ? null
      : await createToken(verifyIdentifier(input.email), user.id, 60 * 24);
    if (token) {
      await sendVerificationEmail(input.email, token);
    }

    if (autoVerify) {
      const meta = await requestMeta();
      await createSession({ id: user.id, role: user.role }, meta);
    }

    return ok(
      {
        user,
        verification: { required: !autoVerify },
        redirect: autoVerify ? "/dashboard" : "/login?registered=1",
      },
      201,
    );
  } catch (error) {
    return handleError(error);
  }
}
