import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

function pageWindow(page: number, pageCount: number): (number | "…")[] {
  if (pageCount <= 7) {
    return Array.from({ length: pageCount }, (_, index) => index + 1);
  }
  const pages = new Set<number>([1, pageCount, page - 1, page, page + 1]);
  const sorted = [...pages].filter((value) => value >= 1 && value <= pageCount).sort((a, b) => a - b);
  const result: (number | "…")[] = [];
  for (let index = 0; index < sorted.length; index += 1) {
    if (index > 0 && sorted[index] - sorted[index - 1] > 1) result.push("…");
    result.push(sorted[index]);
  }
  return result;
}

export function Pagination({
  page,
  pageCount,
  searchParams,
  basePath = "/resources",
}: {
  page: number;
  pageCount: number;
  searchParams: Record<string, string | undefined>;
  basePath?: string;
}) {
  if (pageCount <= 1) return null;

  const href = (target: number) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(searchParams)) {
      if (key === "page" || !value) continue;
      params.set(key, value);
    }
    if (target > 1) params.set("page", String(target));
    const query = params.toString();
    return query ? `${basePath}?${query}` : basePath;
  };

  return (
    <nav
      className="flex items-center justify-center gap-1 pt-8"
      aria-label="Pagination"
    >
      <Link
        href={href(Math.max(1, page - 1))}
        aria-disabled={page === 1}
        className={cn(
          "inline-flex h-9 items-center gap-1 rounded-[3px] border px-3 text-sm",
          page === 1
            ? "pointer-events-none opacity-50"
            : "hover:bg-accent",
        )}
      >
        <ChevronLeft className="h-4 w-4" /> Prev
      </Link>

      {pageWindow(page, pageCount).map((item, index) =>
        item === "…" ? (
          <span key={`ellipsis-${index}`} className="px-2 text-sm text-muted-foreground">
            …
          </span>
        ) : (
          <Link
            key={item}
            href={href(item)}
            aria-current={item === page ? "page" : undefined}
            className={cn(
              "inline-flex h-9 w-9 items-center justify-center rounded-[3px] border text-sm",
              item === page
                ? "border-primary bg-primary text-primary-foreground"
                : "hover:bg-accent",
            )}
          >
            {item}
          </Link>
        ),
      )}

      <Link
        href={href(Math.min(pageCount, page + 1))}
        aria-disabled={page === pageCount}
        className={cn(
          "inline-flex h-9 items-center gap-1 rounded-[3px] border px-3 text-sm",
          page === pageCount
            ? "pointer-events-none opacity-50"
            : "hover:bg-accent",
        )}
      >
        Next <ChevronRight className="h-4 w-4" />
      </Link>
    </nav>
  );
}
