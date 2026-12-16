"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Bookmark,
  LayoutDashboard,
  LogOut,
  Menu,
  PlusCircle,
  Shield,
  Upload,
  X,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui";
import { ThemeToggle } from "@/components/theme-toggle";
import { cn, initials } from "@/lib/utils";

type HeaderUser = {
  id: string;
  name: string;
  email: string;
  role: string;
  avatarUrl: string | null;
};

const NAV = [
  { href: "/resources", label: "Browse" },
  { href: "/resources/new", label: "Upload", icon: Upload },
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/bookmarks", label: "Bookmarks", icon: Bookmark },
];

function isActive(pathname: string, href: string): boolean {
  if (href === "/resources") {
    return (
      pathname === "/resources" ||
      (pathname.startsWith("/resources/") &&
        pathname !== "/resources/new" &&
        !pathname.endsWith("/edit"))
    );
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SiteHeader({ user }: { user: HeaderUser | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // Close the mobile disclosure with Escape and hand focus back to its trigger
  // so keyboard users are not stranded inside a menu that just disappeared.
  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        menuButtonRef.current?.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const isStaff = user?.role === "ADMIN" || user?.role === "MODERATOR";

  async function logout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur supports-[backdrop-filter]:bg-background/75">
      <div className="container flex h-16 items-center gap-3">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-[3px] bg-foreground font-serif text-[17px] font-semibold leading-none text-background">
            CV
          </span>
          <span className="font-serif text-[19px] font-semibold tracking-tight">
            CampusVault
          </span>
        </Link>

        <nav className="ml-5 hidden items-center gap-0.5 md:flex">
          {NAV.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground",
                  active &&
                    "text-foreground after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:bg-brand",
                )}
              >
                {item.label}
              </Link>
            );
          })}
          {isStaff ? (
            <Link
              href="/admin"
              aria-current={pathname.startsWith("/admin") ? "page" : undefined}
              className={cn(
                "relative flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground",
                pathname.startsWith("/admin") &&
                  "text-foreground after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:bg-brand",
              )}
            >
              <Shield className="h-3.5 w-3.5" /> Admin
            </Link>
          ) : null}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {user ? (
            <>
              <Link
                href="/resources/new"
                className={cn(buttonVariants({ size: "sm" }), "hidden sm:inline-flex")}
              >
                <PlusCircle className="h-4 w-4" /> Upload
              </Link>
              <Link
                href={`/profile/${user.id}`}
                className="hidden items-center gap-2 rounded-[4px] border bg-card py-1 pl-1 pr-3 text-sm transition-colors hover:border-foreground/30 sm:flex"
                title={user.email}
              >
                {user.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.avatarUrl}
                    alt=""
                    className="h-7 w-7 rounded-[2px] object-cover"
                  />
                ) : (
                  <span className="grid h-7 w-7 place-items-center rounded-[2px] bg-secondary font-mono text-[11px] font-semibold text-foreground">
                    {initials(user.name)}
                  </span>
                )}
                <span className="max-w-[9rem] truncate">{user.name}</span>
              </Link>
              <Button
                variant="ghost"
                size="icon"
                onClick={logout}
                disabled={loggingOut}
                aria-label="Sign out"
                title="Sign out"
                className="hidden sm:inline-flex"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className={cn(buttonVariants({ size: "sm" }), "hidden sm:inline-flex")}
              >
                Create account
              </Link>
            </>
          )}

          <ThemeToggle />

          <Button
            ref={menuButtonRef}
            variant="ghost"
            size="icon"
            className="md:hidden"
            onClick={() => setOpen((value) => !value)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="mobile-navigation"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {open ? (
        <div id="mobile-navigation" className="border-t bg-background md:hidden">
          <nav
            aria-label="Mobile navigation"
            className="container flex flex-col py-2"
          >
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={
                  isActive(pathname, item.href) ? "page" : undefined
                }
                className={cn(
                  "flex items-center gap-2 border-l-2 border-transparent px-3 py-2.5 text-sm font-medium hover:bg-secondary/60",
                  isActive(pathname, item.href) &&
                    "border-brand bg-secondary/60 text-foreground",
                )}
              >
                {item.icon ? <item.icon className="h-4 w-4" /> : null}
                {item.label}
              </Link>
            ))}
            {isStaff ? (
              <Link
                href="/admin"
                aria-current={pathname.startsWith("/admin") ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2 border-l-2 border-transparent px-3 py-2.5 text-sm font-medium hover:bg-secondary/60",
                  pathname.startsWith("/admin") &&
                    "border-brand bg-secondary/60 text-foreground",
                )}
              >
                <Shield className="h-4 w-4" /> Admin
              </Link>
            ) : null}
            <div className="my-2 h-px bg-border" />
            {user ? (
              <>
                <Link
                  href={`/profile/${user.id}`}
                  className="rounded-[3px] px-3 py-2.5 text-sm font-medium hover:bg-secondary/60"
                >
                  {user.name}
                </Link>
                <Link
                  href="/settings/profile"
                  className="rounded-[3px] px-3 py-2.5 text-sm font-medium hover:bg-secondary/60"
                >
                  Profile settings
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  className="flex items-center gap-2 rounded-[3px] px-3 py-2.5 text-left text-sm font-medium text-muted-foreground hover:bg-secondary/60"
                >
                  <LogOut className="h-4 w-4" /> Sign out
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-[3px] px-3 py-2.5 text-sm font-medium hover:bg-secondary/60"
                >
                  Sign in
                </Link>
                <Link
                  href="/register"
                  className="rounded-[3px] px-3 py-2.5 text-sm font-medium hover:bg-secondary/60"
                >
                  Create account
                </Link>
              </>
            )}
          </nav>
        </div>
      ) : null}
    </header>
  );
}
