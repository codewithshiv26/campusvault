import Link from "next/link";
import { FileQuestion } from "lucide-react";
import { buttonVariants } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="container flex min-h-[60vh] items-center justify-center py-16">
      <div className="w-full max-w-lg rounded-[4px] border bg-card">
        <div className="border-t-2 border-brand px-8 py-10 text-center">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-[3px] border bg-secondary text-muted-foreground">
            <FileQuestion className="h-7 w-7" />
          </div>
          <p className="mt-5 font-mono text-[11px] text-muted-foreground">
            Catalog / missing record
          </p>
          <h1 className="mt-1.5 font-serif text-3xl font-semibold tracking-[-0.015em]">
            We couldn&apos;t find that page
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
            The resource may have been deleted, rejected by moderators, or the
            link is wrong.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Link href="/resources" className={buttonVariants()}>
              Browse resources
            </Link>
            <Link href="/" className={buttonVariants({ variant: "outline" })}>
              Go home
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
