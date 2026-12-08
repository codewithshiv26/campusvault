import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";

const PROTECTED_PREFIXES = ["/dashboard", "/bookmarks", "/admin", "/settings"];
const PROTECTED_EXACT = ["/resources/new"];
const AUTH_PAGES = ["/login", "/register"];

function secret(): Uint8Array | null {
  const value = process.env.SESSION_SECRET;
  if (!value || value.length < 32) return null;
  return new TextEncoder().encode(value);
}

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const token = request.cookies.get("cv_session")?.value;
  const key = secret();

  let role: string | null = null;
  let signedIn = false;

  if (token && key) {
    try {
      const { payload } = await jwtVerify(token, key, { algorithms: ["HS256"] });
      signedIn = true;
      role = typeof payload.role === "string" ? payload.role : null;
    } catch {
      signedIn = false;
    }
  }

  const isProtected =
    PROTECTED_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    ) || PROTECTED_EXACT.includes(pathname);

  if (isProtected && !signedIn) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(url);
  }

  if (
    (pathname === "/admin" || pathname.startsWith("/admin/")) &&
    signedIn &&
    role !== "ADMIN" &&
    role !== "MODERATOR"
  ) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  if (AUTH_PAGES.includes(pathname) && signedIn) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/bookmarks/:path*",
    "/settings/:path*",
    "/admin",
    "/admin/:path*",
    "/resources/new",
    "/login",
    "/register",
  ],
};
