import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { prisma } from "./prisma";

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/**
 * Creates a single-use token. The raw token is returned once (for the email
 * link); only its SHA-256 hash is stored.
 */
export async function createToken(
  identifier: string,
  userId: string | null,
  ttlMinutes = 60 * 24,
): Promise<string> {
  await prisma.verificationToken.deleteMany({ where: { identifier } });
  const raw = randomBytes(32).toString("hex");
  await prisma.verificationToken.create({
    data: {
      identifier,
      token: hashToken(raw),
      expires: new Date(Date.now() + ttlMinutes * 60 * 1000),
      userId,
    },
  });
  return raw;
}

export type TokenPurpose = "verify" | "reset";

/**
 * Returns the token row and deletes it (single use). The purpose is checked so
 * an email-verification link can never be replayed as a password-reset link.
 */
export async function consumeToken(
  purpose: TokenPurpose,
  identifier: string | null,
  rawToken: string,
) {
  if (!rawToken || rawToken.length < 32) return null;
  const record = await prisma.verificationToken.findUnique({
    where: { token: hashToken(rawToken) },
  });
  if (!record) return null;
  if (!record.identifier.startsWith(`${purpose}:`)) return null;
  if (identifier && record.identifier !== identifier) return null;
  if (record.expires.getTime() <= Date.now()) {
    await prisma.verificationToken
      .delete({ where: { id: record.id } })
      .catch(() => undefined);
    return null;
  }
  await prisma.verificationToken
    .delete({ where: { id: record.id } })
    .catch(() => undefined);
  return record;
}

export const verifyIdentifier = (email: string) => `verify:${email}`;
export const resetIdentifier = (email: string) => `reset:${email}`;
