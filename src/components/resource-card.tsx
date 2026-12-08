import Link from "next/link";
import { Download, FileText, Heart, MessageSquare, Star } from "lucide-react";
import { ResourceTypeBadge } from "@/components/resource-badge";
import { cn, timeAgo } from "@/lib/utils";

export type ResourceCardData = {
  id: string;
  title: string;
  description: string;
  type: string;
  thumbnailUrl: string | null;
  mimeType: string;
  downloads: number;
  ratingAvg: number;
  ratingCount: number;
  createdAt: Date | string;
  subject: { name: string; code: string };
  semester: { number: number };
  branch: { code: string; name: string };
  college?: { name: string };
  uploader?: { name: string };
  tags?: { tag: { name: string; slug: string } }[];
  _count?: { comments: number; likes: number };
};

const GRADIENTS: Record<string, string> = {
  PYQ: "from-indigo-500/20 via-indigo-500/5 to-transparent",
  NOTES: "from-emerald-500/20 via-emerald-500/5 to-transparent",
  TEST_PAPER: "from-amber-500/20 via-amber-500/5 to-transparent",
  IMPORTANT_NOTES: "from-rose-500/20 via-rose-500/5 to-transparent",
  ASSIGNMENT: "from-sky-500/20 via-sky-500/5 to-transparent",
  LAB: "from-violet-500/20 via-violet-500/5 to-transparent",
  SYLLABUS: "from-teal-500/20 via-teal-500/5 to-transparent",
  OTHER: "from-zinc-500/20 via-zinc-500/5 to-transparent",
};

export function ResourceCard({ resource }: { resource: ResourceCardData }) {
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-xl border bg-card transition-all hover:-translate-y-0.5 hover:shadow-md">
      <Link
        href={`/resources/${resource.id}`}
        className="relative block aspect-[16/9] w-full overflow-hidden bg-muted"
      >
        {resource.thumbnailUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={resource.thumbnailUrl}
            alt=""
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            loading="lazy"
          />
        ) : (
          <div
            className={cn(
              "flex h-full w-full items-center justify-center bg-gradient-to-br",
              GRADIENTS[resource.type] ?? GRADIENTS.OTHER,
            )}
          >
            <FileText className="h-12 w-12 text-foreground/30" />
          </div>
        )}
        <div className="absolute left-3 top-3">
          <ResourceTypeBadge type={resource.type} />
        </div>
      </Link>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          <span className="font-medium text-foreground/80">{resource.branch.code}</span>
          <span aria-hidden>·</span>
          <span>Semester {resource.semester.number}</span>
          {resource.college ? (
            <>
              <span aria-hidden>·</span>
              <span className="truncate">{resource.college.name}</span>
            </>
          ) : null}
        </div>

        <Link href={`/resources/${resource.id}`}>
          <h3 className="line-clamp-2 font-semibold leading-snug transition-colors group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
            {resource.title}
          </h3>
        </Link>

        <p className="line-clamp-2 text-sm text-muted-foreground">
          {resource.description}
        </p>

        <div className="mt-auto flex items-center justify-between gap-3 border-t pt-3 text-xs text-muted-foreground">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <Download className="h-3.5 w-3.5" />
              {resource.downloads}
            </span>
            <span className="flex items-center gap-1">
              <Star
                className={cn(
                  "h-3.5 w-3.5",
                  resource.ratingCount > 0
                    ? "fill-amber-400 text-amber-400"
                    : "text-muted-foreground/40",
                )}
              />
              {resource.ratingCount > 0 ? resource.ratingAvg.toFixed(1) : "—"}
            </span>
            {resource._count?.comments ? (
              <span className="flex items-center gap-1">
                <MessageSquare className="h-3.5 w-3.5" />
                {resource._count.comments}
              </span>
            ) : null}
            {resource._count?.likes ? (
              <span className="flex items-center gap-1">
                <Heart className="h-3.5 w-3.5" />
                {resource._count.likes}
              </span>
            ) : null}
          </div>
          <span className="truncate">{timeAgo(resource.createdAt)}</span>
        </div>
      </div>
    </article>
  );
}
