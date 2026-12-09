import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createToken, verifyIdentifier } from "@/lib/tokens";
import { mailConfigured, sendVerificationEmail } from "@/lib/mail";
import { emailSchema } from "@/lib/validation";
import { handleError, ok, readJson } from "@/lib/api";
import { rateLimit, rateLimitKey } from "@/lib/rate-limit";

const schema = z.object({ email: emailSchema });

const GENERIC_MESSAGE =
  "If that account still needs verification, a new link has been sent.";

export async function POST(request: Request) {
  try {
    const ipLimit = rateLimit(
      rateLimitKey(request, "resend-verification"),
      10,
      15 * 60 * 1000,
    );
    if (!ipLimit.ok) {
      return ok({ message: GENERIC_MESSAGE });
    }

    const input = await readJson(request, schema);

    // A per-address limit prevents using this endpoint to mail-bomb someone.
    const emailLimit = rateLimit(
      `resend-verification:${input.email}`,
      3,
      15 * 60 * 1000,
    );
    if (!emailLimit.ok) {
      return ok({ message: GENERIC_MESSAGE });
    }

    const user = await prisma.user.findUnique({
      where: { email: input.email },
      select: { id: true, email: true, emailVerified: true },
    });

    if (user && !user.emailVerified) {
      const token = await createToken(
        verifyIdentifier(user.email),
        user.id,
        60 * 24,
      );
      await sendVerificationEmail(user.email, token);
      if (!mailConfigured()) {
        console.info(
          "[auth] Verification email requested without SMTP; the link was logged above (development only).",
        );
      }
    }

    return ok({ message: GENERIC_MESSAGE });
  } catch (error) {
    return handleError(error);
  }
}
