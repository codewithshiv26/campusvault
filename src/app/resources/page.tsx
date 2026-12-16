import type { Metadata } from "next";
import Link from "next/link";
import { FileSearch, Filter, Upload } from "lucide-react";
import { ResourceCard } from "@/components/resource-card";
import { ResourceFilters } from "@/components/resource-filters";
import { Pagination } from "@/components/pagination";
import { Badge, EmptyState, buttonVariants } from "@/components/ui";
import { getSession } from "@/lib/session";
import { getTrendingTags, listResources } from "@/lib/resources";
import { getTaxonomy } from "@/lib/taxonomy";
import { resourceQuerySchema } from "@/lib/validation";
import { RESOURCE_TYPE_LABELS } from "@/lib/constants";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Browse resources",
  description:
    "Search PYQs, notes, test papers and important questions by college, branch, semester, subject and exam year.",
};

type SearchParams = Record<string, string | string[] | undefined>;

function flatten(raw: SearchParams): Record<string, string | undefined> {
  const result: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(raw)) {
    result[key] = Array.isArray(value) ? value[0] : value;
  }
  return result;
}

export default async function ResourcesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const raw = await searchParams;
  const current = flatten(raw);
  const parsed = resourceQuerySchema.safeParse(current);
  const query = parsed.success ? parsed.data : {};
  const page = query.page ?? 1;

  const [session, taxonomy, tags] = await Promise.all([
    getSession(),
    getTaxonomy(),
    getTrendingTags(10),
  ]);

  const data = await listResources({ ...query, page }, session?.user ?? null);

  const activeType = query.type ? RESOURCE_TYPE_LABELS[query.type] : null;
  const uploaderName = query.uploader ? data.items[0]?.uploader.name : null;
  const activeSubject = query.subject
    ? taxonomy.subjects.find((subject) => subject.id === query.subject)
    : null;

  return (
    <>
      <section className="border-b bg-secondary/30">
        <div className="container py-9">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="border-l-2 border-brand pl-4">
              <h1 className="text-3xl font-semibold tracking-tight">
                Browse the archive
              </h1>
              <p className="mt-1.5 font-mono text-[11px] text-muted-foreground">
                {data.total} resource{data.total === 1 ? "" : "s"} across{" "}
                {taxonomy.colleges.length} colleges and{" "}
                {taxonomy.semesters.length} semesters
              </p>
            </div>
            <Link href="/resources/new" className={buttonVariants()}>
              <Upload className="h-4 w-4" /> Upload
            </Link>
          </div>

          {tags.length > 0 ? (
            <div className="mt-5 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs">
              <span className="flex items-center gap-1 font-mono text-[11px] text-muted-foreground">
                <Filter className="h-3 w-3" /> Trending
              </span>
              {tags.map((tag) => (
                <Link
                  key={tag.slug}
                  href={`/resources?tag=${tag.slug}`}
                  className={cn(
                    "text-muted-foreground underline decoration-border underline-offset-4 transition-colors hover:text-foreground hover:decoration-brand",
                    query.tag === tag.slug && "text-foreground decoration-brand",
                  )}
                >
                  #{tag.name}
                  <span className="ml-1 font-mono text-[10px] text-muted-foreground/70">
                    {tag.count}
                  </span>
                </Link>
              ))}
            </div>
          ) : null}
        </div>
      </section>

      <div className="container py-8">
        <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
          <div>
            <ResourceFilters taxonomy={taxonomy} current={current} />
          </div>

          <div className="min-w-0">
            {!parsed.success ? (
              <p className="mb-4 rounded-[4px] border border-amber-600/30 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-300">
                Some filters looked invalid and were ignored. Try choosing from
                the lists.
              </p>
            ) : null}

            <div
              role="group"
              aria-label="Active filters"
              className="mb-5 flex flex-wrap items-center gap-2 text-sm"
            >
              {query.q ? (
                <Badge variant="secondary">Search: {query.q}</Badge>
              ) : null}
              {activeType ? <Badge variant="secondary">{activeType}</Badge> : null}
              {activeSubject ? (
                <Badge variant="secondary">
                  {activeSubject.code} / {activeSubject.name}
                </Badge>
              ) : null}
              {query.tag ? <Badge variant="secondary">#{query.tag}</Badge> : null}
              {query.uploader ? (
                <Badge variant="secondary">
                  By {uploaderName ?? "contributor"}
                </Badge>
              ) : null}
              {query.q ||
              activeType ||
              activeSubject ||
              query.tag ||
              query.uploader ? (
                <Link
                  href="/resources"
                  className="text-xs text-muted-foreground underline decoration-border underline-offset-4 hover:text-foreground"
                >
                  Clear all
                </Link>
              ) : null}
            </div>

            {data.items.length === 0 ? (
              <EmptyState
                icon={<FileSearch className="h-5 w-5" />}
                title="No resources match those filters"
                description="Try removing a filter, searching a broader term, or be the first to upload this resource."
                action={
                  <div className="flex flex-wrap justify-center gap-2">
                    <Link href="/resources" className={buttonVariants({ variant: "outline" })}>
                      Reset filters
                    </Link>
                    <Link href="/resources/new" className={buttonVariants()}>
                      Upload a resource
                    </Link>
                  </div>
                }
              />
            ) : (
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {data.items.map((resource) => (
                  <ResourceCard key={resource.id} resource={resource} />
                ))}
              </div>
            )}

            <Pagination
              page={data.page}
              pageCount={data.pageCount}
              searchParams={current}
            />
          </div>
        </div>
      </div>
    </>
  );
}
