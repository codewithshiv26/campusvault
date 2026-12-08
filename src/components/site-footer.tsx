import Link from "next/link";
import { GraduationCap } from "lucide-react";

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t bg-muted/30">
      <div className="container flex flex-col gap-8 py-10 md:flex-row md:items-start md:justify-between">
        <div className="max-w-sm space-y-3">
          <div className="flex items-center gap-2 font-semibold">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary text-primary-foreground">
              <GraduationCap className="h-4 w-4" />
            </span>
            CampusVault
          </div>
          <p className="text-sm text-muted-foreground">
            A community-maintained vault of PYQs, notes and important questions
            for every semester. Built by students, for students.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-8 text-sm sm:grid-cols-3">
          <div className="space-y-2">
            <p className="font-medium">Explore</p>
            <Link href="/resources" className="block text-muted-foreground hover:text-foreground">
              All resources
            </Link>
            <Link href="/resources?type=PYQ" className="block text-muted-foreground hover:text-foreground">
              PYQs
            </Link>
            <Link href="/resources?type=NOTES" className="block text-muted-foreground hover:text-foreground">
              Notes
            </Link>
          </div>
          <div className="space-y-2">
            <p className="font-medium">Contribute</p>
            <Link href="/resources/new" className="block text-muted-foreground hover:text-foreground">
              Upload a file
            </Link>
            <Link href="/register" className="block text-muted-foreground hover:text-foreground">
              Create account
            </Link>
            <Link href="/dashboard" className="block text-muted-foreground hover:text-foreground">
              My dashboard
            </Link>
          </div>
          <div className="space-y-2">
            <p className="font-medium">About</p>
            <Link href="/resources?sort=rating" className="block text-muted-foreground hover:text-foreground">
              Top rated
            </Link>
            <Link href="/bookmarks" className="block text-muted-foreground hover:text-foreground">
              Saved resources
            </Link>
          </div>
        </div>
      </div>
      <div className="border-t">
        <div className="container flex flex-col gap-2 py-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} CampusVault. Content is user-generated.</p>
          <p>Please verify exam material before relying on it.</p>
        </div>
      </div>
    </footer>
  );
}
