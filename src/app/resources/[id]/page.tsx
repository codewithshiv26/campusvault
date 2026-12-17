import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  CalendarDays,
  Download,
  ExternalLink,
  FileText,
  Heart,
  MessageSquare,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { ResourceActions } from "@/components/resource-actions";
import { ResourceComments } from "@/components/resource-comments";
import { VersionDownload } from "@/components/version-download";
import { PdfPreview } from "@/components/pdf-preview";
import { ResourceTypeBadge } from "@/components/resource-badge";
import { Stars } from "@/components/stars";
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  buttonVariants,
} from "@/components/ui";
import { getSession } from "@/lib/session";
import { canManageResource, getResourceDetail } from "@/lib/resources";
import { isStaff } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatBytes, formatDate, initials, truncate } from "@/lib/utils";
import {
  buildLearningResourceJsonLd,
  serializeJsonLd,
} from "@/lib/structured-data";

type Context = { params: Promise<{ id: string }> };

/** Human name of an Office document type. */
function officeLabel(mimeType: string): string {
  if (mimeType.includes("wordprocessingml")) return "Word document";
  if (mimeType.includes("msword")) return "Word document";
  if (mimeType.includes("presentationml")) return "PowerPoint presentation";
  if (mimeType.includes("mspowerpoint")) return "PowerPoint presentation";
  return "document";
}

/** The application that can open the document. */
function officeApp(mimeType: string): string {
  if (mimeType.includes("presentationml") || mimeType.includes("mspowerpoint")) {
    return "PowerPoint or Google Slides";
  }
  if (mimeType.includes("wordprocessingml") || mimeType.includes("msword")) {
    return "Word or Google Docs";
  }
  return "its native app";
}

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
    alternates: { canonical: `/resources/${id}` },
    openGraph: {
      type: "article",
      url: `/resources/${id}`,
      title: resource.title,
      description,
      images: resource.thumbnailUrl ? [resource.thumbnailUrl] : undefined,
    },
    twitter: {
      card: "summary_large_image",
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

  // Structured data helps search engines show the course, semester and type
  // alongside the result instead of treating an upload as an anonymous file.
  const structuredData = buildLearningResourceJsonLd(resource);

  return (
    <div className="container py-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(structuredData),
        }}
      />
      <nav className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
        <Link href="/resources" className="hover:text-foreground">
          Resources
        </Link>
        <span aria-hidden>/</span>
        <Link
          href={`/resources?branch=${resource.branchId}`}
          className="hover:text-foreground"
        >
          {resource.branch.code}
        </Link>
        <span aria-hidden>/</span>
        <Link
          href={`/resources?subject=${resource.subjectId}`}
          className="hover:text-foreground"
        >
          {resource.subject.code}
        </Link>
        <span aria-hidden>/</span>
        <span className="max-w-[16rem] truncate text-foreground">
          {resource.title}
        </span>
      </nav>

      <header className="mt-4 border-b pb-6">
        <div className="border-l-2 border-brand pl-4 sm:pl-5">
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
          <h1 className="mt-3 text-balance font-serif text-3xl font-semibold leading-[1.1] tracking-[-0.015em] sm:text-4xl">
            {resource.title}
          </h1>
          <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] text-muted-foreground">
            <span className="font-medium text-foreground/80">
              {resource.college.name}
            </span>
            <span aria-hidden>/</span>
            <span>
              {resource.branch.code} — {resource.branch.name}
            </span>
            <span aria-hidden>/</span>
            <span>
              Sem {resource.semester.number} · {resource.subject.code} —{" "}
              {resource.subject.name}
            </span>
          </p>
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <CalendarDays className="h-3.5 w-3.5" /> Filed{" "}
              {formatDate(resource.createdAt)}
            </span>
            <span className="flex items-center gap-1.5">
              <Download className="h-3.5 w-3.5" /> {resource.downloads} downloads
            </span>
            <span className="flex items-center gap-1.5">
              <MessageSquare className="h-3.5 w-3.5" /> {resource._count.comments}{" "}
              comments
            </span>
            <span className="flex items-center gap-1.5">
              <Heart className="h-3.5 w-3.5" /> {resource._count.likes} likes
            </span>
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2.5 text-sm">
            <Stars value={resource.ratingAvg} size="md" />
            <span className="text-xs text-muted-foreground">
              {resource.ratingCount > 0
                ? `${resource.ratingAvg.toFixed(1)} · ${resource.ratingCount} rating${resource.ratingCount === 1 ? "" : "s"}`
                : "No ratings yet"}
            </span>
          </div>
        </div>
        {resource.status === "PENDING" && canManage ? (
          <p className="mt-4 rounded-[4px] border border-amber-600/30 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-300">
            This upload is waiting for moderator approval. Only you and staff can
            see it right now.
          </p>
        ) : null}
      </header>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-8">
          <Card className="overflow-hidden">
            <CardHeader className="flex-row items-center justify-between space-y-0 border-b py-3">
              <CardTitle className="font-serif text-base font-semibold">
                Preview
              </CardTitle>
              <div className="flex items-center gap-3">
                <a
                  href={resource.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 font-mono text-[11px] text-muted-foreground hover:text-foreground"
                >
                  Open in new tab <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {isImage ? (
                <a href={resource.fileUrl} target="_blank" rel="noopener noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={resource.fileUrl}
                    alt={resource.title}
                    className="max-h-[640px] w-full bg-muted object-contain"
                  />
                </a>
              ) : isPdf ? (
                // The PDF is drawn with PDF.js instead of the browser's own
                // viewer: an embedded PDF is a blank frame in several
                // browsers (and on every mobile Safari), which is why the
                // reader is part of the app.
                <PdfPreview
                  url={resource.fileUrl}
                  fileName={resource.fileName}
                />
              ) : (
                <div className="paper-lines flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
                  <FileText className="h-10 w-10 text-muted-foreground/60" />
                  <div>
                    <p className="font-serif text-lg font-semibold">
                      No inline preview for this format
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {resource.fileName} is a{" "}
                      {officeLabel(resource.mimeType)}. Open it in a new tab or
                      download it to read the content in{" "}
                      {officeApp(resource.mimeType)}.
                    </p>
                  </div>
                  <div className="mt-2 flex flex-wrap justify-center gap-2">
                    <a
                      href={resource.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={buttonVariants({ size: "sm" })}
                    >
                      Open in new tab
                    </a>
                    <a
                      href={`${resource.fileUrl}?download=1&name=${encodeURIComponent(
                        resource.fileName,
                      )}`}
                      className={buttonVariants({ size: "sm", variant: "outline" })}
                    >
                      Download
                    </a>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <section>
            <h2 className="border-b pb-2 font-serif text-xl font-semibold">
              About this record
            </h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
              {resource.description}
            </p>
            {resource.tags.length > 0 ? (
              <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs">
                <span className="font-mono text-[11px] text-muted-foreground">
                  Tags
                </span>
                {resource.tags.map(({ tag }) => (
                  <Link
                    key={tag.slug}
                    href={`/resources?tag=${tag.slug}`}
                    className="text-muted-foreground underline decoration-border underline-offset-4 transition-colors hover:text-foreground hover:decoration-brand"
                  >
                    #{tag.name}
                  </Link>
                ))}
              </div>
            ) : null}
          </section>

          <section>
            <h2 className="flex items-baseline gap-2 border-b pb-2 font-serif text-xl font-semibold">
              Version history
              <span className="font-mono text-[11px] font-normal text-muted-foreground">
                {resource.versions.length} on file
              </span>
            </h2>
            <ol className="mt-3 space-y-2.5">
              {resource.versions.map((version) => (
                <li
                  key={version.id}
                  className="flex flex-wrap items-start justify-between gap-3 rounded-[4px] border bg-card p-4"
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
                    <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                      {version.createdBy.name} · {formatDate(version.createdAt)} ·{" "}
                      {formatBytes(version.fileSize)}
                    </p>
                  </div>
                  <VersionDownload
                    resourceId={resource.id}
                    versionId={version.id}
                    versionNumber={version.version}
                  />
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

        <aside className="space-y-5 lg:sticky lg:top-20 lg:h-fit">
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
            <CardHeader className="border-b py-3">
              <CardTitle className="font-serif text-base font-semibold">
                Catalog details
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 py-4 text-sm">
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
                <div key={label} className="flex items-baseline">
                  <span className="shrink-0 text-muted-foreground">{label}</span>
                  <span className="leader" aria-hidden />
                  <span className="max-w-[62%] truncate text-right font-medium capitalize">
                    {value}
                  </span>
                </div>
              ))}
              <div className="mt-4 flex items-start gap-2 border-t pt-3 text-xs text-muted-foreground">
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
              <p className="font-mono text-[11px] text-muted-foreground">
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
                    className="h-10 w-10 rounded-[3px] object-cover"
                  />
                ) : (
                  <span className="grid h-10 w-10 place-items-center rounded-[3px] border bg-secondary font-mono text-xs font-semibold">
                    {initials(resource.uploader.name)}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="truncate font-serif text-base font-semibold leading-tight">
                    {resource.uploader.name}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Joined {formatDate(resource.uploader.createdAt)}
                  </p>
                </div>
              </Link>
              {resource.uploader.bio ? (
                <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                  {resource.uploader.bio}
                </p>
              ) : null}
              <Link
                href={`/profile/${resource.uploader.id}`}
                className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-brand underline decoration-brand/40 underline-offset-4 hover:decoration-brand"
              >
                View profile <ExternalLink className="h-3 w-3" />
              </Link>
            </CardContent>
          </Card>

          {canManage ? (
            <Link
              href={`/resources/${resource.id}/edit`}
              className="flex items-center justify-center gap-2 rounded-[4px] border border-dashed p-3 text-sm text-muted-foreground transition-colors hover:border-solid hover:border-foreground/40 hover:bg-card hover:text-foreground"
            >
              <Upload className="h-4 w-4" /> Replace file or edit details
            </Link>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
