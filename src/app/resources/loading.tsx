export default function ResourcesLoading() {
  return (
    <div className="container py-8">
      <div className="h-8 w-56 animate-pulse rounded-[3px] bg-muted" />
      <div className="mt-2 h-4 w-80 max-w-full animate-pulse rounded bg-muted" />
      <div className="mt-8 grid gap-6 lg:grid-cols-[280px_1fr]">
        <div className="h-96 animate-pulse rounded-[4px] border bg-muted/40" />
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <div
              key={index}
              className="overflow-hidden rounded-[4px] border"
            >
              <div className="h-36 animate-pulse bg-muted" />
              <div className="space-y-3 p-4">
                <div className="h-4 w-4/5 animate-pulse rounded-[2px] bg-muted" />
                <div className="h-3 w-full animate-pulse rounded-[2px] bg-muted" />
                <div className="h-3 w-2/3 animate-pulse rounded-[2px] bg-muted" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
