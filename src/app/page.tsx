import Link from "next/link";
import {
  BookOpenCheck,
  Download,
  FileSearch,
  GitBranch,
  Search,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { CatalogSpecimen } from "@/components/catalog-specimen";
import { ResourceCard } from "@/components/resource-card";
import { Button, buttonVariants, EmptyState } from "@/components/ui";
import { RESOURCE_TYPES } from "@/lib/constants";
import {
  getPlatformStats,
  getResourceTypeCounts,
  getTrendingTags,
  listResources,
} from "@/lib/resources";
import { getSession } from "@/lib/session";
import { cn } from "@/lib/utils";

const numberFormat = new Intl.NumberFormat("en-IN");

const FEATURES = [
  {
    icon: FileSearch,
    title: "Search that respects the catalogue",
    body: "Filter by college, branch, semester, subject, type and exam year. Search titles, descriptions and tags without wading through noise.",
  },
  {
    icon: GitBranch,
    title: "A file can be corrected",
    body: "Missing pages or a wrong answer key? Upload a new version and keep the old one on record instead of scattering duplicates.",
  },
  {
    icon: ShieldCheck,
    title: "Reviewed before it goes public",
    body: "Reports and a moderation queue keep wrong-semester scans and low-quality uploads out of the public shelves.",
  },
];

export default async function HomePage() {
  // Resolve the session first: it is a dynamic API and marks the route as
  // dynamic before any database query is issued (important during builds).
  const session = await getSession();
  const [stats, recent, tags, typeCounts] = await Promise.all([
    getPlatformStats(),
    listResources({ page: 1, perPage: 6, sort: "newest" }, null),
    getTrendingTags(6),
    getResourceTypeCounts(),
  ]);

  const specimen = recent.items[0];

  return (
    <>
      <section className="border-b bg-secondary/30">
        <div className="container grid gap-12 py-12 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:py-20">
          <div className="border-l-2 border-brand pl-5 sm:pl-7">
            <p className="font-mono text-[11px] text-muted-foreground">
              {numberFormat.format(stats.resources)} approved records /{" "}
              {stats.subjects} subjects
            </p>
            <h1 className="mt-4 max-w-[13ch] text-balance font-serif text-4xl font-semibold leading-[1.02] tracking-[-0.02em] sm:text-5xl lg:text-[62px]">
              The papers your seniors wished they had.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground">
              Previous-year question papers, unit notes, lab files and syllabi
              for every college, branch and semester. Filed, rated and kept
              current by the students who use them.
            </p>

            <form action="/resources" method="get" className="mt-7 max-w-xl">
              <label
                htmlFor="home-search"
                className="mb-1.5 block font-mono text-[11px] text-muted-foreground"
              >
                Search the archive
              </label>
              <div className="flex items-center rounded-[4px] border bg-card p-1 transition-shadow focus-within:ring-2 focus-within:ring-ring">
                <Search className="ml-2 h-4 w-4 shrink-0 text-muted-foreground" />
                <input
                  id="home-search"
                  name="q"
                  type="search"
                  placeholder="Try “DBMS PYQ”, “semester 4 notes”, “data structures”…"
                  className="h-10 min-w-0 flex-1 bg-transparent px-2 text-sm outline-none placeholder:text-muted-foreground"
                />
                <Button type="submit" className="shrink-0">
                  Search
                </Button>
              </div>
            </form>

            {tags.length > 0 ? (
              <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs">
                <span className="font-mono text-[11px] text-muted-foreground">
                  Popular
                </span>
                {tags.map((tag) => (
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

            <dl className="mt-9 grid max-w-xl grid-cols-2 gap-y-5 border-t pt-5 sm:grid-cols-4 sm:divide-x sm:divide-border">
              {[
                { label: "Resources", value: stats.resources },
                { label: "Downloads", value: stats.downloads },
                { label: "Subjects", value: stats.subjects },
                { label: "Contributors", value: stats.contributors },
              ].map((item) => (
                <div key={item.label} className="sm:px-4 sm:first:pl-0">
                  <dt className="font-mono text-[11px] text-muted-foreground">
                    {item.label}
                  </dt>
                  <dd className="mt-0.5 font-serif text-2xl font-semibold tabular-nums">
                    {numberFormat.format(item.value)}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          {specimen ? (
            <aside className="lg:pl-4">
              <CatalogSpecimen resource={specimen} />
              <p className="mt-3 text-center font-mono text-[11px] text-muted-foreground">
                One of {numberFormat.format(stats.resources)} records in the vault
              </p>
            </aside>
          ) : null}
        </div>
      </section>

      <section className="container py-14">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b pb-4">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">
              Browse by shelf
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Eight kinds of records, each filed where you would look for it.
            </p>
          </div>
          <Link
            href="/resources"
            className="text-sm font-medium text-brand underline decoration-brand/40 underline-offset-4 hover:decoration-brand"
          >
            All resources
          </Link>
        </div>
        <div className="mt-4 grid gap-x-10 sm:grid-cols-2">
          {RESOURCE_TYPES.slice(0, 8).map((type) => (
            <Link
              key={type.value}
              href={`/resources?type=${type.value}`}
              className="group flex items-center gap-3 border-b py-4 transition-colors hover:bg-secondary/40"
            >
              <BookOpenCheck className="h-4 w-4 shrink-0 text-muted-foreground transition-colors group-hover:text-brand" />
              <div className="min-w-0 flex-1">
                <p className="font-serif text-base font-medium">{type.label}</p>
                <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                  {type.description}
                </p>
              </div>
              <span className="font-mono text-xs tabular-nums text-muted-foreground">
                {typeCounts[type.value] ?? 0}
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="container pb-14">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b pb-4">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">
              Recently filed
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              The latest papers and notes added to the archive.
            </p>
          </div>
          <Link
            href="/resources?sort=newest"
            className="text-sm font-medium text-brand underline decoration-brand/40 underline-offset-4 hover:decoration-brand"
          >
            Browse all
          </Link>
        </div>
        {recent.items.length === 0 ? (
          <EmptyState
            className="mt-6"
            icon={<BookOpenCheck className="h-5 w-5" />}
            title="The shelves are empty for now"
            description="Nobody has filed a record in this archive yet. Upload the first set of notes or papers and it will show up here once a moderator approves it."
            action={
              <Link href="/resources/new" className={buttonVariants()}>
                Upload the first resource
              </Link>
            }
          />
        ) : (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {recent.items.map((resource) => (
              <ResourceCard key={resource.id} resource={resource} />
            ))}
          </div>
        )}
      </section>

      <section className="border-y bg-card">
        <div className="container grid gap-8 py-12 md:grid-cols-3">
          {FEATURES.map((feature) => (
            <div key={feature.title} className="border-t-2 border-foreground/80 pt-4">
              <div className="flex items-center gap-2">
                <feature.icon className="h-4 w-4 text-brand" />
                <h2 className="font-serif text-lg font-semibold tracking-tight">
                  {feature.title}
                </h2>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {feature.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="container py-14">
        <div className="border-t-4 border-brand bg-foreground px-6 py-10 text-background sm:px-10">
          <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
            <div className="max-w-xl">
              <h2 className="font-serif text-3xl font-semibold tracking-tight">
                Got notes your batch needs?
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-background/70">
                Upload a PDF, tag it correctly and help hundreds of juniors.
                Every upload is reviewed before it joins the public shelves.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-3">
              {session ? (
                <Link
                  href="/resources/new"
                  className={cn(
                    buttonVariants({ size: "lg" }),
                    "bg-background text-foreground hover:bg-background/90",
                  )}
                >
                  <Upload className="h-4 w-4" /> Upload a resource
                </Link>
              ) : (
                <>
                  <Link
                    href="/register"
                    className={cn(
                      buttonVariants({ size: "lg" }),
                      "bg-background text-foreground hover:bg-background/90",
                    )}
                  >
                    Create an account
                  </Link>
                  <Link
                    href="/resources"
                    className={cn(
                      buttonVariants({ variant: "outline", size: "lg" }),
                      "border-background/40 bg-transparent text-background hover:bg-background/10 hover:text-background",
                    )}
                  >
                    Browse the archive
                  </Link>
                </>
              )}
            </div>
          </div>
          <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 border-t border-background/15 pt-4 font-mono text-[11px] text-background/60">
            <span className="flex items-center gap-1.5">
              <Upload className="h-3.5 w-3.5" /> One file per upload
            </span>
            <span className="flex items-center gap-1.5">
              <Download className="h-3.5 w-3.5" /> Downloads counted
            </span>
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5" /> Reviewed by staff
            </span>
          </div>
        </div>
      </section>
    </>
  );
}
