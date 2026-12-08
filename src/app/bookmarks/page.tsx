import type { Metadata } from "next";
import Link from "next/link";
import { Bookmark } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { resourceCardInclude } from "@/lib/resources";
import { ResourceCard } from "@/components/resource-card";
import { EmptyState, buttonVariants } from "@/components/ui";

export const metadata: Metadata = { title: "Bookmarks" };

export default async function BookmarksPage() {
  const session = await requireUser("/bookmarks");
  const bookmarks = await prisma.bookmark.findMany({
    where: { userId: session.user.id, resource: { status: "APPROVED" } },
    orderBy: { createdAt: "desc" },
    include: { resource: { include: resourceCardInclude } },
  });

  return (
    <div className="container py-10">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        Saved
      </p>
      <h1 className="mt-1 flex items-center gap-2 text-2xl font-bold tracking-tight sm:text-3xl">
        <Bookmark className="h-6 w-6" /> Bookmarks
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {bookmarks.length} resource{bookmarks.length === 1 ? "" : "s"} saved for
        later.
      </p>

      {bookmarks.length === 0 ? (
        <EmptyState
          className="mt-8"
          icon={<Bookmark className="h-5 w-5" />}
          title="No bookmarks yet"
          description="Tap Save on any resource to keep it here for exam week."
          action={
            <Link href="/resources" className={buttonVariants()}>
              Browse resources
            </Link>
          }
        />
      ) : (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {bookmarks.map((bookmark) => (
            <ResourceCard key={bookmark.id} resource={bookmark.resource} />
          ))}
        </div>
      )}
    </div>
  );
}
