import Link from "next/link";
import { Star } from "lucide-react";
import { ResourceTypeBadge } from "@/components/resource-badge";
import type { ResourceCardData } from "@/components/resource-card";
import { cn, timeAgo } from "@/lib/utils";

export function CatalogSpecimen({ resource }: { resource: ResourceCardData }) {
  const catalogNumber = resource.id.slice(-6).toUpperCase();

  return (
    <article className="relative rounded-[4px] border bg-card p-5 sm:p-6">
      <div
        aria-hidden
        className="absolute -right-2.5 -top-3 -rotate-6 rounded-[2px] border-2 border-brand/70 px-2 py-0.5 font-mono text-[10px] font-medium tracking-[0.18em] text-brand/80"
      >
        IN THE VAULT
      </div>

      <div className="flex items-center justify-between gap-4 border-b pb-3 font-mono text-[11px] text-muted-foreground">
        <span>Recent acquisition</span>
        <span>No. {catalogNumber}</span>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <ResourceTypeBadge type={resource.type} />
        <span className="font-mono text-[11px] text-muted-foreground">
          Semester {resource.semester.number}
        </span>
      </div>

      <h2 className="mt-3 font-serif text-2xl font-semibold leading-tight tracking-tight">
        <Link
          href={`/resources/${resource.id}`}
          className="decoration-brand/40 underline-offset-4 hover:underline"
        >
          {resource.title}
        </Link>
      </h2>

      <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground">
        {resource.description}
      </p>

      <dl className="mt-5 space-y-2 text-sm">
        {[
          ["Subject", `${resource.subject.code} / ${resource.subject.name}`],
          ["Shelf", `${resource.branch.code} / ${resource.branch.name}`],
          ["Filed", timeAgo(resource.createdAt)],
        ].map(([label, value]) => (
          <div key={label} className="flex items-baseline">
            <dt className="shrink-0 text-muted-foreground">{label}</dt>
            <span className="leader" aria-hidden />
            <dd className="max-w-[60%] truncate text-right font-medium">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t pt-3">
        <div className="flex items-center gap-4 font-mono text-[11px] text-muted-foreground">
          <span>{resource.downloads} downloads</span>
          <span className="flex items-center gap-1">
            <Star
              className={cn(
                "h-3.5 w-3.5",
                resource.ratingCount > 0
                  ? "fill-amber-400 text-amber-400"
                  : "text-muted-foreground/40",
              )}
            />
            {resource.ratingCount > 0 ? resource.ratingAvg.toFixed(1) : "unrated"}
          </span>
        </div>
        <Link
          href={`/resources/${resource.id}`}
          className="text-sm font-medium text-brand underline decoration-brand/40 underline-offset-4 hover:decoration-brand"
        >
          Open record
        </Link>
      </div>
    </article>
  );
}
