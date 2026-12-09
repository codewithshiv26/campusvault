import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { ZodError, type ZodTypeAny, type z } from "zod";
import { AppError } from "./errors";
import { getSession } from "./session";

export function ok<T>(data: T, status = 200): NextResponse {
  return NextResponse.json(data, { status });
}

export function fail(
  message: string,
  status = 400,
  code = "BAD_REQUEST",
  extra?: Record<string, unknown>,
): NextResponse {
  return NextResponse.json(
    { error: { message, code, ...extra } },
    { status },
  );
}

export async function readJson<TSchema extends ZodTypeAny>(
  request: Request,
  schema: TSchema,
): Promise<z.infer<TSchema>> {
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    throw new AppError("Invalid JSON body", 400, "INVALID_JSON");
  }
  return schema.parse(json);
}

export async function apiUser() {
  const session = await getSession();
  if (!session) {
    throw new AppError("You must be signed in to do that.", 401, "UNAUTHORIZED");
  }
  return session;
}

export async function apiStaff() {
  const session = await apiUser();
  if (session.user.role !== "ADMIN" && session.user.role !== "MODERATOR") {
    throw new AppError("Staff access required.", 403, "FORBIDDEN");
  }
  return session;
}

export async function apiAdmin() {
  const session = await apiUser();
  if (session.user.role !== "ADMIN") {
    throw new AppError("Admin access required.", 403, "FORBIDDEN");
  }
  return session;
}

export function handleError(error: unknown): NextResponse {
  if (error instanceof AppError) {
    return fail(error.message, error.status, error.code, error.details);
  }
  if (error instanceof ZodError) {
    return fail("Some fields need fixing.", 422, "VALIDATION", {
      issues: error.flatten(),
    });
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return fail("That already exists.", 409, "CONFLICT");
    }
    if (error.code === "P2025") {
      return fail("Not found.", 404, "NOT_FOUND");
    }
    if (error.code === "P2003") {
      return fail(
        "This item is still referenced by other records.",
        409,
        "FOREIGN_KEY",
      );
    }
    if (error.code === "P2034") {
      return fail(
        "The request conflicted with another change. Please try again.",
        409,
        "CONFLICT",
      );
    }
  }
  if (error instanceof SyntaxError) {
    return fail("Invalid request body.", 400, "INVALID_BODY");
  }
  console.error("[api] Unhandled error:", error);
  return fail("Something went wrong. Please try again.", 500, "INTERNAL");
}
