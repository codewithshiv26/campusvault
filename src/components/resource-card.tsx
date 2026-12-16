import Link from "next/link";
import { Download, FileText, MessageSquare, Star } from "lucide-react";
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

export function ResourceCard({ resource }: { resource: ResourceCardData }) {
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-[4px] border bg-card transition-colors hover:border-foreground/35">
      <Link
        href={`/resources/${resource.id}`}
        className="relative block aspect-[16/9] w-full overflow-hidden border-b bg-secondary/35"
      >
        {resource.thumbnailUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={resource.thumbnailUrl}
            alt=""
            className="h-full w-full object-cover outline outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10"
            loading="lazy"
          />
        ) : (
          <div className="paper-lines flex h-full w-full items-center justify-center">
            <span className="rounded-[3px] border bg-card p-3">
              <FileText className="h-8 w-8 text-muted-foreground/60" />
            </span>
          </div>
        )}
        <span className="absolute left-3 top-3">
          <ResourceTypeBadge
            type={resource.type}
            className="bg-background/95 backdrop-blur"
          />
        </span>
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
          <span className="shrink-0 font-medium text-foreground/75">
            {resource.branch.code}
          </span>
          <span className="shrink-0 text-muted-foreground/60" aria-hidden>
            /
          </span>
          <span className="shrink-0">Sem {resource.semester.number}</span>
          {resource.college ? (
            <>
              <span className="shrink-0 text-muted-foreground/60" aria-hidden>
                /
              </span>
              <span className="min-w-0 truncate">{resource.college.name}</span>
            </>
          ) : null}
        </div>

        <Link href={`/resources/${resource.id}`} className="mt-2">
          <h3 className="line-clamp-2 font-serif text-lg font-semibold leading-snug tracking-tight decoration-brand/40 underline-offset-4 group-hover:underline">
            {resource.title}
          </h3>
        </Link>

        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
          {resource.description}
        </p>

        <div className="flex-1" />

        <div className="mt-4 flex items-center justify-between gap-3 border-t pt-3 font-mono text-[11px] text-muted-foreground">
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
          </div>
          <span className="truncate">{timeAgo(resource.createdAt)}</span>
        </div>
      </div>
    </article>
  );
}
