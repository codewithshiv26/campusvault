import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { ProfileSettingsForm } from "@/components/profile-settings-form";
import { buttonVariants } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getTaxonomy } from "@/lib/taxonomy";

export const metadata: Metadata = { title: "Profile settings" };

export default async function ProfileSettingsPage() {
  const session = await requireUser("/settings/profile");
  const [user, taxonomy] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { id: session.user.id },
      select: {
        id: true,
        name: true,
        bio: true,
        avatarUrl: true,
        collegeId: true,
        branchId: true,
        semesterId: true,
      },
    }),
    getTaxonomy(),
  ]);

  return (
    <div className="container max-w-5xl py-8">
      <Link
        href={`/profile/${user.id}`}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4" /> Back to profile
      </Link>
      <div className="mt-4 flex flex-wrap items-start justify-between gap-4 border-b pb-5">
        <div className="border-l-2 border-brand pl-4">
          <p className="font-mono text-[11px] text-muted-foreground">
            Account / settings
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold tracking-[-0.015em]">
            Profile settings
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
            Update how you appear to other students and keep your academic
            details accurate so relevant resources are easier to find.
          </p>
        </div>
        <Link
          href="/settings/security"
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          Password &amp; security
        </Link>
      </div>

      <div className="mt-8">
        <ProfileSettingsForm initial={user} taxonomy={taxonomy} />
      </div>
    </div>
  );
}
