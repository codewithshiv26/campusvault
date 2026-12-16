import { prisma } from "@/lib/prisma";
import { resourceCardInclude } from "@/lib/resources";
import { requireUser } from "@/lib/auth";
import { DashboardStats } from "@/components/dashboard-stats";
import { ResendVerification } from "@/components/resend-verification";
import { ResourceCard } from "@/components/resource-card";
import { Badge, EmptyState, buttonVariants } from "@/components/ui";
import { RESOURCE_TYPE_LABELS } from "@/lib/constants";
import { formatDate } from "@/lib/utils";
import Link from "next/link";
import {
  Bookmark,
  Download,
  FileText,
  MessageSquare,
  Upload,
} from "lucide-react";
import { cn } from "@/lib/utils";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const session = await requireUser("/dashboard");
  const userId = session.user.id;

  const [
    uploads,
    uploadCount,
    bookmarks,
    downloads,
    aggregate,
    bookmarkCount,
    commentCount,
  ] = await Promise.all([
    prisma.resource.findMany({
      where: { uploaderId: userId },
      orderBy: { createdAt: "desc" },
      take: 12,
      include: resourceCardInclude,
    }),
    prisma.resource.count({ where: { uploaderId: userId } }),
    prisma.bookmark.findMany({
      where: { userId, resource: { status: "APPROVED" } },
      orderBy: { createdAt: "desc" },
      take: 6,
      include: { resource: { include: resourceCardInclude } },
    }),
    prisma.download.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 8,
      include: {
        resource: {
          select: { id: true, title: true, fileName: true, createdAt: true },
        },
      },
    }),
    prisma.resource.aggregate({
      where: { uploaderId: userId },
      _sum: { downloads: true },
      _avg: { ratingAvg: true },
    }),
    prisma.bookmark.count({
      where: { userId, resource: { status: "APPROVED" } },
    }),
    prisma.comment.count({ where: { userId, deletedAt: null } }),
  ]);

  const totalDownloads = aggregate._sum.downloads ?? 0;
  const averageRating = aggregate._avg.ratingAvg ?? 0;

  return (
    <div className="container py-10">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b pb-5">
        <div className="border-l-2 border-brand pl-4">
          <p className="font-mono text-[11px] text-muted-foreground">
            Reading room / {session.user.role.toLowerCase()}
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold tracking-[-0.015em]">
            Welcome back, {session.user.name.split(" ")[0]}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {session.user.role === "STUDENT"
              ? "Your uploads, saved records and activity."
              : `${session.user.role.toLowerCase()} account · uploads, saved records and activity.`}
          </p>
        </div>
        <Link href="/resources/new" className={buttonVariants()}>
          <Upload className="h-4 w-4" /> Upload resource
        </Link>
      </div>

      {!session.user.emailVerified ? (
        <div
          role="status"
          className="mt-5 rounded-[4px] border border-amber-600/30 bg-amber-500/10 p-4 text-sm"
        >
          <p className="font-medium text-amber-800 dark:text-amber-300">
            Verify your email
          </p>
          <p className="mt-0.5 text-amber-700/80 dark:text-amber-400/80">
            Check your inbox for the verification link. Some features are
            limited until then.
          </p>
          <ResendVerification email={session.user.email} />
        </div>
      ) : null}

      <DashboardStats
        uploads={uploadCount}
        downloads={totalDownloads}
        bookmarks={bookmarkCount}
        rating={averageRating}
        comments={commentCount}
      />

      <section className="mt-10">
        <div className="flex items-end justify-between gap-3">
          <div className="flex-1">
            <h2 className="flex items-baseline gap-2 border-b pb-2 font-serif text-xl font-semibold">
              <FileText className="h-4 w-4 self-center text-brand" /> My uploads
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Edit metadata, replace files or delete your resources.
              {uploadCount > uploads.length
                ? ` Showing the ${uploads.length} most recent of ${uploadCount}.`
                : ""}
            </p>
          </div>
        </div>

        {uploads.length === 0 ? (
          <EmptyState
            className="mt-4"
            icon={<Upload className="h-5 w-5" />}
            title="You haven't uploaded anything yet"
            description="Share a PYQ or your notes — it takes less than a minute."
            action={
              <Link href="/resources/new" className={buttonVariants()}>
                Upload your first resource
              </Link>
            }
          />
        ) : (
          <div className="mt-4 overflow-hidden rounded-[4px] border">
            <div className="divide-y">
              {uploads.map((resource) => (
                <div
                  key={resource.id}
                  className="flex flex-wrap items-center gap-3 bg-card p-4 transition-colors hover:bg-secondary/30"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/resources/${resource.id}`}
                        className="line-clamp-1 font-medium hover:underline"
                      >
                        {resource.title}
                      </Link>
                      <Badge
                        variant={
                          resource.status === "APPROVED"
                            ? "success"
                            : resource.status === "PENDING"
                              ? "warning"
                              : "destructive"
                        }
                      >
                        {resource.status.toLowerCase()}
                      </Badge>
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                      {RESOURCE_TYPE_LABELS[resource.type]} / {resource.branch.code}{" "}
                      / Sem {resource.semester.number} /{" "}
                      {formatDate(resource.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-4 font-mono text-[11px] text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Download className="h-3.5 w-3.5" /> {resource.downloads}
                    </span>
                    <span className="flex items-center gap-1">
                      <MessageSquare className="h-3.5 w-3.5" />
                      {resource._count.comments}
                    </span>
                    <Link
                      href={`/resources/${resource.id}/edit`}
                      className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                    >
                      Edit
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_360px]">
        <section>
          <div className="flex items-end justify-between gap-3">
            <div className="flex-1">
              <h2 className="flex items-baseline gap-2 border-b pb-2 font-serif text-xl font-semibold">
                <Bookmark className="h-4 w-4 self-center text-brand" /> Saved
                resources
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Quick access to what you bookmarked.
              </p>
            </div>
            <Link
              href="/bookmarks"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              View all
            </Link>
          </div>
          {bookmarks.length === 0 ? (
            <EmptyState
              className="mt-4 py-10"
              icon={<Bookmark className="h-5 w-5" />}
              title="Nothing saved yet"
              description="Bookmark resources to find them here before exams."
              action={
                <Link href="/resources" className={buttonVariants({ variant: "outline" })}>
                  Browse resources
                </Link>
              }
            />
          ) : (
            <div className="mt-4 grid gap-5 sm:grid-cols-2">
              {bookmarks.map((bookmark) => (
                <ResourceCard key={bookmark.id} resource={bookmark.resource} />
              ))}
            </div>
          )}
        </section>

        <aside className="space-y-4">
          <div className="rounded-[4px] border bg-card p-5">
            <h2 className="flex items-center gap-2 border-b pb-2 font-serif text-base font-semibold">
              <Download className="h-4 w-4 text-brand" /> Recent downloads
            </h2>
            {downloads.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">
                Downloads you make will be listed here.
              </p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {downloads.map((download) => (
                  <li key={download.id}>
                    <Link
                      href={`/resources/${download.resource.id}`}
                      className="line-clamp-2 text-sm decoration-brand/40 underline-offset-4 hover:underline"
                    >
                      {download.resource.title}
                    </Link>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      {formatDate(download.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-[4px] border bg-card p-5 text-sm">
            <h2 className="border-b pb-2 font-serif text-base font-semibold">
              Quick links
            </h2>
            <div className="mt-3 space-y-2">
              <Link href="/resources?sort=rating" className="block text-muted-foreground hover:text-foreground">
                Top rated resources
              </Link>
              <Link href="/resources?type=PYQ" className="block text-muted-foreground hover:text-foreground">
                Latest PYQs
              </Link>
              <Link href="/resources/new" className="block text-muted-foreground hover:text-foreground">
                Upload something new
              </Link>
              {session.user.role !== "STUDENT" ? (
                <Link href="/admin" className="block text-muted-foreground hover:text-foreground">
                  Moderation dashboard
                </Link>
              ) : null}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
