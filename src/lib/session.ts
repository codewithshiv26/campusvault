import "server-only";

import { createHash } from "node:crypto";
import { cookies, headers } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { cache } from "react";
import type { Role } from "@prisma/client";
import { prisma } from "./prisma";

export const SESSION_COOKIE = "cv_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: Role;
  avatarUrl: string | null;
  emailVerified: Date | null;
  collegeId: string | null;
  branchId: string | null;
  semesterId: string | null;
};

function sessionSecret(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error(
      "SESSION_SECRET is missing or too short (min 32 characters). Set it in .env",
    );
  }
  return new TextEncoder().encode(secret);
}

export function hashIp(ip: string | null | undefined): string | null {
  if (!ip) return null;
  return createHash("sha256")
    .update(`${ip}:${process.env.SESSION_SECRET ?? "salt"}`)
    .digest("hex")
    .slice(0, 24);
}

export async function createSession(
  user: { id: string; role: Role },
  meta?: { userAgent?: string | null; ip?: string | null },
): Promise<void> {
  const sessionId = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000);

  await prisma.session.create({
    data: {
      id: sessionId,
      sessionToken: sessionId,
      userId: user.id,
      expiresAt,
      userAgent: meta?.userAgent?.slice(0, 255) ?? null,
      ipHash: hashIp(meta?.ip),
    },
  });

  const token = await new SignJWT({ sid: sessionId, role: user.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(expiresAt)
    .sign(sessionSecret());

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) {
    try {
      const { payload } = await jwtVerify(token, sessionSecret(), {
        algorithms: ["HS256"],
      });
      const sid = typeof payload.sid === "string" ? payload.sid : null;
      if (sid) {
        await prisma.session.deleteMany({ where: { sessionToken: sid } });
      }
    } catch {
      // Invalid or expired token: nothing to revoke.
    }
  }
  cookieStore.delete(SESSION_COOKIE);
}

export const getSession = cache(
  async (): Promise<{ user: SessionUser; sessionId: string } | null> => {
    // IMPORTANT: `cookies()` must be called outside a try/catch. Next.js uses a
    // special thrown error to detect dynamic APIs during static prerendering;
    // swallowing it makes DB-backed pages look static and breaks `next build`
    // when the database is unavailable. Let it propagate.
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE)?.value;
    if (!token) return null;

    try {
      const { payload } = await jwtVerify(token, sessionSecret(), {
        algorithms: ["HS256"],
      });
      const sid = typeof payload.sid === "string" ? payload.sid : null;
      if (!sid) return null;

      const session = await prisma.session.findUnique({
        where: { sessionToken: sid },
        include: { user: true },
      });

      if (!session) return null;
      if (session.expiresAt.getTime() <= Date.now()) {
        await prisma.session
          .delete({ where: { id: session.id } })
          .catch(() => undefined);
        return null;
      }

      const user = session.user;
      return {
        sessionId: session.id,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          avatarUrl: user.avatarUrl,
          emailVerified: user.emailVerified,
          collegeId: user.collegeId,
          branchId: user.branchId,
          semesterId: user.semesterId,
        },
      };
    } catch {
      return null;
    }
  },
);

export async function requestMeta() {
  const headerStore = await headers();
  return {
    userAgent: headerStore.get("user-agent"),
    ip:
      headerStore.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      headerStore.get("x-real-ip"),
  };
}
