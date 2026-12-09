import Link from "next/link";
import {
  ArrowRight,
  BookOpenCheck,
  Download,
  FileSearch,
  GitBranch,
  ShieldCheck,
  Sparkles,
  Upload,
  Users,
} from "lucide-react";
import { ResourceCard } from "@/components/resource-card";
import { Button, buttonVariants } from "@/components/ui";
import { RESOURCE_TYPES, RESOURCE_TYPE_LABELS } from "@/lib/constants";
import {
  getPlatformStats,
  getTrendingTags,
  listResources,
} from "@/lib/resources";
import { getSession } from "@/lib/session";
import { cn } from "@/lib/utils";

const numberFormat = new Intl.NumberFormat("en-IN");

export default async function HomePage() {
  // Resolve the session first: it is a dynamic API and marks the route as
  // dynamic before any database query is issued (important during builds).
  const session = await getSession();
  const [stats, recent, tags] = await Promise.all([
    getPlatformStats(),
    listResources({ page: 1, perPage: 6, sort: "newest" }, null),
    getTrendingTags(6),
  ]);

  return (
    <>
      <section className="relative overflow-hidden border-b">
        <div className="pointer-events-none absolute inset-0 grid-pattern opacity-70" />
        <div className="container relative py-16 sm:py-24">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border bg-background/80 px-3 py-1 text-xs font-medium text-muted-foreground shadow-sm">
              <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
              Built by students, for students
            </span>
            <h1 className="mt-5 text-balance text-4xl font-bold tracking-tight sm:text-5xl md:text-6xl">
              Every PYQ. Every note.{" "}
              <span className="bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 bg-clip-text text-transparent dark:from-indigo-400 dark:via-violet-400 dark:to-fuchsia-400">
                One search away.
              </span>
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-balance text-base text-muted-foreground sm:text-lg">
              Previous year papers, unit-wise notes, test papers and important
              questions for every semester — shared, rated and kept up to date
              by students like you.
            </p>

            <form
              action="/resources"
              method="get"
              className="mx-auto mt-8 flex max-w-xl items-center gap-2 rounded-xl border bg-background p-1.5 shadow-sm"
            >
              <FileSearch className="ml-2 h-5 w-5 shrink-0 text-muted-foreground" />
              <input
                name="q"
                type="search"
                placeholder="Try “DBMS PYQ”, “semester 4 notes”, “data structures”…"
                aria-label="Search resources"
                className="h-10 min-w-0 flex-1 bg-transparent px-1 text-sm outline-none placeholder:text-muted-foreground"
              />
              <Button type="submit" className="shrink-0">
                Search
              </Button>
            </form>

            {tags.length > 0 ? (
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs">
                <span className="text-muted-foreground">Popular:</span>
                {tags.map((tag) => (
                  <Link
                    key={tag.slug}
                    href={`/resources?tag=${tag.slug}`}
                    className="rounded-full border bg-background/70 px-2.5 py-1 text-muted-foreground transition-colors hover:border-indigo-500/40 hover:text-foreground"
                  >
                    #{tag.name}
                  </Link>
                ))}
              </div>
            ) : null}
          </div>

          <dl className="mx-auto mt-12 grid max-w-3xl grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "Resources", value: stats.resources },
              { label: "Downloads", value: stats.downloads },
              { label: "Subjects", value: stats.subjects },
              { label: "Contributors", value: stats.contributors },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border bg-background/70 p-4 text-center shadow-sm backdrop-blur"
              >
                <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {item.label}
                </dt>
                <dd className="mt-1 text-2xl font-bold tabular-nums">
                  {numberFormat.format(item.value)}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="container py-12">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">Browse by type</h2>
            <p className="text-sm text-muted-foreground">
              Jump straight to what you need today.
            </p>
          </div>
          <Link
            href="/resources"
            className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
          >
            View everything <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {RESOURCE_TYPES.slice(0, 8).map((type) => (
            <Link
              key={type.value}
              href={`/resources?type=${type.value}`}
              className="group rounded-xl border bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-indigo-500/40 hover:shadow-md"
            >
              <BookOpenCheck className="h-5 w-5 text-indigo-500" />
              <p className="mt-3 text-sm font-medium">{type.label}</p>
              <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                {type.description}
              </p>
            </Link>
          ))}
        </div>
      </section>

      <section className="container pb-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">Fresh uploads</h2>
            <p className="text-sm text-muted-foreground">
              The latest papers and notes from your community.
            </p>
          </div>
          <Link
            href="/resources?sort=newest"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            Browse all
          </Link>
        </div>
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {recent.items.map((resource) => (
            <ResourceCard key={resource.id} resource={resource} />
          ))}
        </div>
      </section>

      <section className="container py-16">
        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              icon: FileSearch,
              title: "Search that actually finds it",
              body: "Filter by college, branch, semester, subject, type and exam year. Search titles, descriptions and tags.",
            },
            {
              icon: GitBranch,
              title: "Versioned, not scattered",
              body: "Corrected a paper or added missing pages? Upload a new version and keep the old one for reference.",
            },
            {
              icon: ShieldCheck,
              title: "Community moderated",
              body: "Reports and a moderation queue keep low-quality or wrong-semester uploads out of the vault.",
            },
          ].map((feature) => (
            <div key={feature.title} className="rounded-xl border bg-card p-6">
              <div className="grid h-10 w-10 place-items-center rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                <feature.icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-semibold">{feature.title}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{feature.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="container pb-16">
        <div className="relative overflow-hidden rounded-2xl border bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 px-6 py-12 text-white sm:px-12">
          <div className="relative z-10 flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div className="max-w-xl">
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Got notes your batch needs?
              </h2>
              <p className="mt-2 text-white/85">
                Upload a PDF, tag it correctly and help hundreds of juniors.
                Every contribution earns reputation and saves someone a night
                before exams.
              </p>
              <div className="mt-5 flex flex-wrap gap-2 text-sm">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1">
                  <Upload className="h-3.5 w-3.5" /> One-click upload
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1">
                  <Download className="h-3.5 w-3.5" /> Every download counted
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1">
                  <Users className="h-3.5 w-3.5" /> Community rated
                </span>
              </div>
            </div>
            <div className="flex shrink-0 gap-3">
              {session ? (
                <Link
                  href="/resources/new"
                  className={cn(
                    buttonVariants({ size: "lg" }),
                    "bg-white text-indigo-700 hover:bg-white/90",
                  )}
                >
                  Upload a resource
                </Link>
              ) : (
                <>
                  <Link
                    href="/register"
                    className={cn(
                      buttonVariants({ size: "lg" }),
                      "bg-white text-indigo-700 hover:bg-white/90",
                    )}
                  >
                    Create free account
                  </Link>
                  <Link
                    href="/resources"
                    className={cn(
                      buttonVariants({ variant: "outline", size: "lg" }),
                      "border-white/40 bg-transparent text-white hover:bg-white/10 hover:text-white",
                    )}
                  >
                    Browse
                  </Link>
                </>
              )}
            </div>
          </div>
          <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-fuchsia-300/20 blur-2xl" />
        </div>
      </section>

      <section className="container pb-20">
        <div className="rounded-xl border bg-card p-6">
          <h2 className="text-sm font-semibold">Resource types in the vault</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {RESOURCE_TYPES.map((type) => (
              <span
                key={type.value}
                className="rounded-full border px-3 py-1 text-xs text-muted-foreground"
              >
                {RESOURCE_TYPE_LABELS[type.value]}
              </span>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
