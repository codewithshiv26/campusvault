import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t bg-card">
      <div className="container grid gap-10 py-12 md:grid-cols-[1.3fr_2fr]">
        <div className="max-w-sm border-l-2 border-brand pl-4">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-[3px] bg-foreground font-serif text-[15px] font-semibold leading-none text-background">
              CV
            </span>
            <span className="font-serif text-lg font-semibold tracking-tight">
              CampusVault
            </span>
          </Link>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            A student-run archive of previous-year papers, unit notes and lab
            files, organised by college, branch and semester.
          </p>
          <p className="mt-4 font-mono text-[11px] text-muted-foreground">
            Kept current by the people who use it.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-8 text-sm sm:grid-cols-3">
          <div className="space-y-2.5">
            <p className="font-serif font-semibold">Explore</p>
            <Link
              href="/resources"
              className="block text-muted-foreground transition-colors hover:text-brand"
            >
              All resources
            </Link>
            <Link
              href="/resources?type=PYQ"
              className="block text-muted-foreground transition-colors hover:text-brand"
            >
              Previous year papers
            </Link>
            <Link
              href="/resources?type=NOTES"
              className="block text-muted-foreground transition-colors hover:text-brand"
            >
              Notes
            </Link>
          </div>
          <div className="space-y-2.5">
            <p className="font-serif font-semibold">Contribute</p>
            <Link
              href="/resources/new"
              className="block text-muted-foreground transition-colors hover:text-brand"
            >
              Upload a file
            </Link>
            <Link
              href="/register"
              className="block text-muted-foreground transition-colors hover:text-brand"
            >
              Create an account
            </Link>
            <Link
              href="/dashboard"
              className="block text-muted-foreground transition-colors hover:text-brand"
            >
              My dashboard
            </Link>
          </div>
          <div className="space-y-2.5">
            <p className="font-serif font-semibold">About</p>
            <Link
              href="/resources?sort=rating"
              className="block text-muted-foreground transition-colors hover:text-brand"
            >
              Top rated
            </Link>
            <Link
              href="/bookmarks"
              className="block text-muted-foreground transition-colors hover:text-brand"
            >
              Saved resources
            </Link>
          </div>
        </div>
      </div>
      <div className="border-t">
        <div className="container flex flex-col gap-2 py-4 font-mono text-[11px] text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} CampusVault. Content is user-generated.</p>
          <p>Verify exam material before relying on it.</p>
        </div>
      </div>
    </footer>
  );
}
