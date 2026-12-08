"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Bookmark,
  GraduationCap,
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

export function SiteHeader({ user }: { user: HeaderUser | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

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
    <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container flex h-16 items-center gap-3">
        <Link href="/" className="flex items-center gap-2 font-semibold">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary text-primary-foreground">
            <GraduationCap className="h-5 w-5" />
          </span>
          <span className="text-base tracking-tight">CampusVault</span>
        </Link>

        <nav className="ml-4 hidden items-center gap-1 md:flex">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
                (pathname === item.href ||
                  (item.href !== "/resources" && pathname.startsWith(`${item.href}/`))) &&
                  "bg-accent text-foreground",
              )}
            >
              {item.label}
            </Link>
          ))}
          {isStaff ? (
            <Link
              href="/admin"
              className={cn(
                "flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
                pathname.startsWith("/admin") && "bg-accent text-foreground",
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
                className="hidden items-center gap-2 rounded-full border py-1 pl-1 pr-3 text-sm transition-colors hover:bg-accent sm:flex"
                title={user.email}
              >
                {user.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.avatarUrl}
                    alt=""
                    className="h-7 w-7 rounded-full object-cover"
                  />
                ) : (
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-indigo-500/15 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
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
            variant="ghost"
            size="icon"
            className="md:hidden"
            onClick={() => setOpen((value) => !value)}
            aria-label="Toggle menu"
            aria-expanded={open}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {open ? (
        <div className="border-t bg-background md:hidden">
          <nav className="container flex flex-col py-2">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="flex items-center gap-2 rounded-md px-3 py-2.5 text-sm font-medium hover:bg-accent"
              >
                {item.icon ? <item.icon className="h-4 w-4" /> : null}
                {item.label}
              </Link>
            ))}
            {isStaff ? (
              <Link
                href="/admin"
                className="flex items-center gap-2 rounded-md px-3 py-2.5 text-sm font-medium hover:bg-accent"
              >
                <Shield className="h-4 w-4" /> Admin
              </Link>
            ) : null}
            <div className="my-2 h-px bg-border" />
            {user ? (
              <>
                <Link
                  href={`/profile/${user.id}`}
                  className="rounded-md px-3 py-2.5 text-sm font-medium hover:bg-accent"
                >
                  {user.name}
                </Link>
                <Link
                  href="/settings/profile"
                  className="rounded-md px-3 py-2.5 text-sm font-medium hover:bg-accent"
                >
                  Profile settings
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  className="flex items-center gap-2 rounded-md px-3 py-2.5 text-left text-sm font-medium text-muted-foreground hover:bg-accent"
                >
                  <LogOut className="h-4 w-4" /> Sign out
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-md px-3 py-2.5 text-sm font-medium hover:bg-accent"
                >
                  Sign in
                </Link>
                <Link
                  href="/register"
                  className="rounded-md px-3 py-2.5 text-sm font-medium hover:bg-accent"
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
