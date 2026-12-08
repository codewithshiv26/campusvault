import "server-only";

import { notFound, redirect } from "next/navigation";
import type { Role } from "@prisma/client";
import { getSession, type SessionUser } from "./session";

export const STAFF_ROLES: Role[] = ["MODERATOR", "ADMIN"];

export function isStaff(role: Role | string | undefined | null): boolean {
  return role === "MODERATOR" || role === "ADMIN";
}

export function isAdmin(role: Role | string | undefined | null): boolean {
  return role === "ADMIN";
}

/** Redirects to /login when there is no valid session. */
export async function requireUser(
  nextPath = "/dashboard",
): Promise<{ user: SessionUser; sessionId: string }> {
  const session = await getSession();
  if (!session) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }
  return session;
}

/** Requires one of the given roles, returning 404 for logged-in non-staff. */
export async function requireRole(
  roles: Role[],
  nextPath = "/dashboard",
): Promise<{ user: SessionUser; sessionId: string }> {
  const session = await requireUser(nextPath);
  if (!roles.includes(session.user.role)) {
    notFound();
  }
  return session;
}

export async function requireStaff(
  nextPath = "/admin",
): Promise<{ user: SessionUser; sessionId: string }> {
  return requireRole(STAFF_ROLES, nextPath);
}
