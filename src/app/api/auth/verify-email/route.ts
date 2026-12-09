import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { consumeToken } from "@/lib/tokens";
import { appUrl } from "@/lib/mail";

export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token") ?? "";
  const record = await consumeToken("verify", null, token);

  if (!record?.userId) {
    return NextResponse.redirect(
      new URL("/verify-email?error=invalid", appUrl()),
    );
  }

  await prisma.user.update({
    where: { id: record.userId },
    data: { emailVerified: new Date() },
  });

  return NextResponse.redirect(new URL("/login?verified=1", appUrl()));
}
