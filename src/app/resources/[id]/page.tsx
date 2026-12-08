import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  CalendarDays,
  Download,
  ExternalLink,
  FileText,
  GraduationCap,
  Heart,
  Layers,
  MessageSquare,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { ResourceActions } from "@/components/resource-actions";
import { ResourceComments } from "@/components/resource-comments";
import { ResourceTypeBadge } from "@/components/resource-badge";
import { Stars } from "@/components/stars";
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Separator,
} from "@/components/ui";
import { getSession } from "@/lib/session";
import { canManageResource, getResourceDetail } from "@/lib/resources";
import { isStaff } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatBytes, formatDate, initials, truncate } from "@/lib/utils";

type Context = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Context): Promise<Metadata> {
  const { id } = await params;
  const resource = await prisma.resource
    .findUnique({
      where: { id },
      select: {
        title: true,
        description: true,
        status: true,
        thumbnailUrl: true,
      },
    })
    .catch(() => null);

  if (!resource || resource.status !== "APPROVED") {
    return { title: "Resource not found" };
  }

  const description = truncate(resource.description, 155);
  return {
    title: resource.title,
    description,
    openGraph: {
      title: resource.title,
      description,
      images: resource.thumbnailUrl ? [resource.thumbnailUrl] : undefined,
    },
  };
}

export default async function ResourceDetailPage({ params }: Context) {
  const { id } = await params;
  const session = await getSession();
  const viewer = session?.user ?? null;
  const resource = await getResourceDetail(id, viewer);
  if (!resource) notFound();

  const [userRating, bookmark, like] = viewer
    ? await Promise.all([
        prisma.rating.findUnique({
          where: {
            resourceId_userId: { resourceId: resource.id, userId: viewer.id },
          },
          select: { value: true },
        }),
        prisma.bookmark.findUnique({
          where: {
            resourceId_userId: { resourceId: resource.id, userId: viewer.id },
          },
          select: { id: true },
        }),
        prisma.like.findUnique({
          where: {
            resourceId_userId: { resourceId: resource.id, userId: viewer.id },
          },
          select: { id: true },
        }),
      ])
    : [null, null, null];

  const canManage = canManageResource(resource, viewer);
  const staffViewer = viewer ? isStaff(viewer.role) : false;
  const isPdf = resource.mimeType === "application/pdf";
  const isImage = resource.mimeType.startsWith("image/");

  return (
    <div className="container py-8">
      <nav className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
        <Link href="/resources" className="hover:text-foreground">
          Resources
        </Link>
        <span>/</span>
        <Link
          href={`/resources?branch=${resource.branchId}`}
          className="hover:text-foreground"
        >
          {resource.branch.code}
        </Link>
        <span>/</span>
        <Link
          href={`/resources?subject=${resource.subjectId}`}
          className="hover:text-foreground"
        >
          {resource.subject.code}
        </Link>
        <span>/</span>
        <span className="max-w-[16rem] truncate text-foreground">
          {resource.title}
        </span>
      </nav>

      <header className="mt-4">
        <div className="flex flex-wrap items-center gap-2">
          <ResourceTypeBadge type={resource.type} />
          {resource.status !== "APPROVED" ? (
            <Badge
              variant={resource.status === "PENDING" ? "warning" : "destructive"}
            >
              {resource.status === "PENDING" ? "Awaiting approval" : "Rejected"}
            </Badge>
          ) : null}
          {resource.examYear ? (
            <Badge variant="outline">Exam {resource.examYear}</Badge>
          ) : null}
        </div>
        <h1 className="mt-3 text-balance text-2xl font-bold tracking-tight sm:text-3xl">
          {resource.title}
        </h1>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <GraduationCap className="h-4 w-4" /> {resource.college.name}
          </span>
          <span className="flex items-center gap-1.5">
            <Layers className="h-4 w-4" /> {resource.branch.name}
          </span>
          <span>
            Semester {resource.semester.number} · {resource.subject.name} (
            {resource.subject.code})
          </span>
          <span className="flex items-center gap-1.5">
            <CalendarDays className="h-4 w-4" /> {formatDate(resource.createdAt)}
          </span>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
          <Stars value={resource.ratingAvg} size="md" />
          <span className="text-muted-foreground">
            {resource.ratingCount > 0
              ? `${resource.ratingAvg.toFixed(1)} · ${resource.ratingCount} rating${resource.ratingCount === 1 ? "" : "s"}`
              : "No ratings yet"}
          </span>
          <span className="flex items-center gap-1 text-muted-foreground">
            <Download className="h-3.5 w-3.5" /> {resource.downloads} downloads
          </span>
          <span className="flex items-center gap-1 text-muted-foreground">
            <MessageSquare className="h-3.5 w-3.5" /> {resource._count.comments} comments
          </span>
          <span className="flex items-center gap-1 text-muted-foreground">
            <Heart className="h-3.5 w-3.5" /> {resource._count.likes} likes
          </span>
        </div>
        {resource.status === "PENDING" && canManage ? (
          <p className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-400">
            This upload is waiting for moderator approval. Only you and staff can
            see it right now.
          </p>
        ) : null}
      </header>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-8">
          <Card className="overflow-hidden">
            <CardHeader className="flex-row items-center justify-between space-y-0 border-b py-3">
              <CardTitle className="text-sm font-medium">Preview</CardTitle>
              <a
                href={resource.fileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
              >
                Open in new tab <ExternalLink className="h-3 w-3" />
              </a>
            </CardHeader>
            <CardContent className="p-0">
              {isImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={resource.fileUrl}
                  alt={resource.title}
                  className="max-h-[640px] w-full bg-muted object-contain"
                />
              ) : isPdf ? (
                <iframe
                  src={`${resource.fileUrl}#view=FitH`}
                  title={`Preview of ${resource.title}`}
                  className="h-[600px] w-full bg-muted"
                />
              ) : (
                <div className="flex flex-col items-center justify-center gap-3 bg-muted/30 px-6 py-16 text-center">
                  <FileText className="h-12 w-12 text-muted-foreground/50" />
                  <div>
                    <p className="font-medium">Preview isn&apos;t available</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Download the file to view it in{" "}
                      {resource.mimeType === "application/pdf"
                        ? "a PDF reader"
                        : "its native app"}
                      .
                    </p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <section>
            <h2 className="text-lg font-semibold">About this resource</h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
              {resource.description}
            </p>
            {resource.tags.length > 0 ? (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {resource.tags.map(({ tag }) => (
                  <Link
                    key={tag.slug}
                    href={`/resources?tag=${tag.slug}`}
                    className="rounded-full border px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-indigo-500/40 hover:text-foreground"
                  >
                    #{tag.name}
                  </Link>
                ))}
              </div>
            ) : null}
          </section>

          <section>
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              Version history
              <span className="text-sm font-normal text-muted-foreground">
                ({resource.versions.length})
              </span>
            </h2>
            <ol className="mt-3 space-y-3">
              {resource.versions.map((version) => (
                <li
                  key={version.id}
                  className="flex flex-wrap items-start justify-between gap-3 rounded-lg border p-4"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary">v{version.version}</Badge>
                      {version.version === resource.versions[0]?.version ? (
                        <Badge variant="success">Current</Badge>
                      ) : null}
                    </div>
                    <p className="mt-1.5 text-sm">
                      {version.changelog ?? "No changelog provided"}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {version.createdBy.name} · {formatDate(version.createdAt)} ·{" "}
                      {formatBytes(version.fileSize)}
                    </p>
                  </div>
                  <a
                    href={version.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium hover:bg-accent"
                  >
                    <Download className="h-3.5 w-3.5" /> Download
                  </a>
                </li>
              ))}
            </ol>
          </section>

          <ResourceComments
            resourceId={resource.id}
            initialComments={resource.comments}
            currentUserId={viewer?.id ?? null}
            canDeleteAny={canManage}
            isAuthenticated={Boolean(viewer)}
          />
        </div>

        <aside className="space-y-6 lg:sticky lg:top-20 lg:h-fit">
          <Card>
            <CardContent className="p-5">
              <ResourceActions
                resourceId={resource.id}
                fileUrl={resource.fileUrl}
                fileName={resource.fileName}
                status={resource.status}
                canManage={canManage}
                canModerate={staffViewer}
                isAuthenticated={Boolean(viewer)}
                initialDownloads={resource.downloads}
                initialRating={resource.ratingAvg}
                initialRatingCount={resource.ratingCount}
                initialUserRating={userRating?.value ?? null}
                initialBookmarked={Boolean(bookmark)}
                initialLiked={Boolean(like)}
                initialLikes={resource._count.likes}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="py-4">
              <CardTitle className="text-sm font-medium">Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-sm">
              {[
                ["Type", resource.type.replaceAll("_", " ").toLowerCase()],
                ["College", resource.college.name],
                ["Branch", `${resource.branch.code} — ${resource.branch.name}`],
                ["Semester", `Semester ${resource.semester.number}`],
                ["Subject", `${resource.subject.code} — ${resource.subject.name}`],
                ["Exam year", resource.examYear ? String(resource.examYear) : "—"],
                ["File", `${resource.fileName} (${formatBytes(resource.fileSize)})`],
                ["Versions", String(resource.versions.length)],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4">
                  <span className="shrink-0 text-muted-foreground">{label}</span>
                  <span className="text-right font-medium capitalize">{value}</span>
                </div>
              ))}
              <Separator className="my-3" />
              <div className="flex items-start gap-2 text-xs text-muted-foreground">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                <span>
                  Community uploaded. Verify with your syllabus before relying on
                  it for exams.
                </span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Uploaded by
              </p>
              <Link
                href={`/profile/${resource.uploader.id}`}
                className="mt-3 flex items-center gap-3"
              >
                {resource.uploader.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={resource.uploader.avatarUrl}
                    alt=""
                    className="h-10 w-10 rounded-full object-cover"
                  />
                ) : (
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-indigo-500/10 text-sm font-semibold text-indigo-600 dark:text-indigo-400">
                    {initials(resource.uploader.name)}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {resource.uploader.name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Joined {formatDate(resource.uploader.createdAt)}
                  </p>
                </div>
              </Link>
              {resource.uploader.bio ? (
                <p className="mt-3 text-xs text-muted-foreground">
                  {resource.uploader.bio}
                </p>
              ) : null}
              <Link
                href={`/profile/${resource.uploader.id}`}
                className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
              >
                View profile <ExternalLink className="h-3 w-3" />
              </Link>
            </CardContent>
          </Card>

          {canManage ? (
            <Link
              href={`/resources/${resource.id}/edit`}
              className="flex items-center justify-center gap-2 rounded-lg border border-dashed p-3 text-sm text-muted-foreground hover:border-solid hover:bg-accent"
            >
              <Upload className="h-4 w-4" /> Replace file or edit details
            </Link>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
